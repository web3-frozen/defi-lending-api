import type {
  LlamaPoolsResponse,
  LlamaPool,
  LlamaProtocol,
  LlamaBorrowEntry,
  Pool,
  PoolKind,
} from "../types/index.js";
import { recordExternalRequest } from "../metrics.js";
import { borrowRate, supplyRate } from "./rates.js";
import {
  BINANCE_WALLET_CAMPAIGNS,
  isCampaignActive,
  type BinanceWalletCampaign,
} from "./binanceWalletCampaigns.js";

const POOLS_URL = "https://yields.llama.fi/pools";
const LEND_BORROW_URL = "https://yields.llama.fi/lendBorrow";
const PROTOCOLS_URL = "https://api.llama.fi/protocols";
const PROVIDER = "defillama";

/** Normalize chain names from the API to a consistent lowercase key. */
export function normalizeChain(raw: string): string {
  const lower = raw.toLowerCase().trim();
  if (lower === "binance" || lower === "bsc") return "bsc";
  if (lower === "hyperliquid l1" || lower === "hyperliquid") return "hyperliquid";
  if (lower === "avax" || lower === "avalanche") return "avalanche";
  if (lower === "optimism" || lower === "op mainnet") return "op mainnet";
  return lower;
}

/**
 * Jupiter Lend's supply-only Earn vaults live in /pools but not /lendBorrow.
 * Their poolMeta is "Earn" or "Earn (Some Market)".
 */
export function isJupiterEarnVault(pool: LlamaPool): boolean {
  return pool.project === "jupiter-lend" && /^Earn\b/i.test(pool.poolMeta ?? "");
}

async function fetchExternal(operation: string, url: string): Promise<Response> {
  const start = process.hrtime.bigint();

  try {
    const response = await fetch(url);
    const durationSeconds =
      Number(process.hrtime.bigint() - start) / 1_000_000_000;
    recordExternalRequest(
      PROVIDER,
      operation,
      response.ok ? "success" : "http_error",
      durationSeconds
    );
    return response;
  } catch (error) {
    const durationSeconds =
      Number(process.hrtime.bigint() - start) / 1_000_000_000;
    recordExternalRequest(
      PROVIDER,
      operation,
      "network_error",
      durationSeconds
    );
    throw error;
  }
}

/**
 * Fetches pools from DeFiLlama:
 * - every pool in the /lendBorrow join (supply + borrow markets)
 * - supply-only Jupiter Lend Earn vaults
 * - active Binance Wallet campaign pools (including campaigns on lending markets)
 * Every chain is included.
 */
export async function fetchLendingPools(now: Date = new Date()): Promise<Pool[]> {
  const [poolsRes, borrowRes, protocolsRes] = await Promise.all([
    fetchExternal("pools", POOLS_URL),
    fetchExternal("lend_borrow", LEND_BORROW_URL),
    fetchExternal("protocols", PROTOCOLS_URL).catch(() => null),
  ]);

  if (!poolsRes.ok) throw new Error(`DeFiLlama /pools returned ${poolsRes.status}`);
  if (!borrowRes.ok) throw new Error(`DeFiLlama /lendBorrow returned ${borrowRes.status}`);

  const poolsData: LlamaPoolsResponse = await poolsRes.json();
  const borrowData: LlamaBorrowEntry[] = await borrowRes.json();
  const protocolMap = new Map<string, LlamaProtocol>();

  if (protocolsRes?.ok) {
    const protocolData: LlamaProtocol[] = await protocolsRes.json();
    for (const protocol of protocolData) {
      if (protocol.slug) {
        protocolMap.set(protocol.slug.toLowerCase(), protocol);
      }
    }
  } else if (protocolsRes) {
    console.warn(`DeFiLlama /protocols returned ${protocolsRes.status}`);
  }

  const borrowMap = new Map<string, LlamaBorrowEntry>();
  for (const entry of borrowData) {
    borrowMap.set(entry.pool, entry);
  }

  const campaignMap = new Map<string, BinanceWalletCampaign>();
  for (const config of BINANCE_WALLET_CAMPAIGNS) {
    if (isCampaignActive(config.campaign, now)) {
      campaignMap.set(config.poolId, config);
    }
  }

  const pools: Pool[] = [];

  for (const p of poolsData.data) {
    const borrow = borrowMap.get(p.pool);
    const campaignConfig = campaignMap.get(p.pool);
    const includeAsVault = isJupiterEarnVault(p) || campaignConfig != null;
    if (!borrow && !includeAsVault) continue;

    const protocol = protocolMap.get(p.project.toLowerCase());
    const supply = supplyRate(p.apy ?? null, p.apyBase, p.apyReward);
    const borrowParts = borrow
      ? borrowRate(borrow.apyBaseBorrow, borrow.apyRewardBorrow)
      : borrowRate(null, null);
    const kind: PoolKind = borrow ? "lending" : "vault";

    pools.push({
      id: p.pool,
      chain: normalizeChain(p.chain),
      project: p.project,
      protocolName: optionalString(protocol?.name),
      protocolUrl: normalizeExternalUrl(protocol?.url),
      protocolTwitter: normalizeTwitterUrl(protocol?.twitter),
      protocolGithub: normalizeGithubUrl(protocol?.github),
      symbol: campaignConfig?.symbol ?? p.symbol,
      assetLabel: campaignConfig?.assetLabel,
      market: campaignConfig?.market ?? optionalString(p.poolMeta),
      kind,
      campaign: campaignConfig?.campaign,
      tvl: p.tvlUsd,
      apyBase: supply.base,
      apyReward: supply.reward,
      apy: supply.total,
      apyMean30d: p.apyMean30d ?? null,
      apyBaseBorrow: borrowParts.base,
      apyRewardBorrow: borrowParts.reward,
      apyBorrow: borrowParts.total,
      ltv: borrow?.ltv ?? 0,
      totalSupplyUsd: borrow?.totalSupplyUsd ?? p.tvlUsd,
      totalBorrowUsd: borrow?.totalBorrowUsd ?? 0,
      stablecoin: campaignConfig?.stablecoin ?? p.stablecoin,
    });
  }

  return pools;
}

function optionalString(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function normalizeExternalUrl(value: string | null | undefined): string | undefined {
  const url = optionalString(value);
  if (!url) return undefined;
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

function normalizeTwitterUrl(value: string | null | undefined): string | undefined {
  const handle = optionalString(value)?.replace(/^@/, "");
  if (!handle) return undefined;
  return /^https?:\/\//i.test(handle) ? handle : `https://x.com/${handle}`;
}

function normalizeGithubUrl(
  value: string[] | string | null | undefined
): string | undefined {
  const candidate = Array.isArray(value) ? value[0] : value;
  const handle = optionalString(candidate)?.replace(/^@/, "");
  if (!handle) return undefined;
  return /^https?:\/\//i.test(handle) ? handle : `https://github.com/${handle}`;
}
