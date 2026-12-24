import type { Campaign } from "../types/index.js";

/**
 * Binance Wallet limited-time yield campaigns mapped to their underlying
 * DeFiLlama pool. DeFiLlama does not expose the promotional APR, so the API
 * attaches this metadata to the pool's base APY and drops it once the campaign
 * window closes.
 *
 * Update this list when Binance Wallet launches or ends a campaign. Dates are
 * UTC and must cover the whole campaign window.
 */
export interface BinanceWalletCampaign {
  poolId: string;
  /** Override the display/filter symbol when DeFiLlama reports the receipt token. */
  symbol?: string;
  /** Optional display-only asset label when the subscription mints a receipt token. */
  assetLabel?: string;
  /** Override the DeFiLlama poolMeta when it is empty or not user-facing. */
  market?: string;
  /** Override stablecoin classification when the deposit asset is a stablecoin. */
  stablecoin?: boolean;
  campaign: Campaign;
}

export const BINANCE_WALLET_CAMPAIGNS: BinanceWalletCampaign[] = [
  {
    poolId: "4baffe9f-7acf-5520-b1b1-bbe1dc09ff1c",
    campaign: {
      provider: "Binance Wallet",
      name: "RWA Earn Season",
      startsAt: "2026-12-23T00:00:00.000Z",
      endsAt: "2027-01-12T23:59:59.000Z",
      url: "https://www.binance.com/en/events/rwa-season-defi",
      reward: "$100K PROS boosted APR",
      minimum: "100 USDC",
    },
  },
  {
    poolId: "99989c4e-cf3b-5936-89fa-769f7e56cd34",
    campaign: {
      provider: "Binance Wallet",
      name: "RWA Earn Season",
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: "2027-01-29T23:59:59.000Z",
      url: "https://www.binance.com/en/events/rwa-season-defi",
      reward: "$300K USDC boosted APR",
      minimum: "100 USDC",
    },
  },
  {
    poolId: "8f1e17de-9314-5111-aef9-fac7cdab0160",
    symbol: "USDT",
    market: "BlackOpal LiquidStone II · nOPAL",
    stablecoin: true,
    campaign: {
      provider: "Binance Wallet",
      name: "RWA Earn Season",
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: "2027-01-29T23:59:59.000Z",
      url: "https://www.binance.com/en/events/rwa-season-defi",
      reward: "$350K BNB boosted APR",
      minimum: "100 USDT",
    },
  },
  {
    poolId: "31aa8e4b-fd5d-595f-9f05-61606eb4d385",
    symbol: "USDC",
    market: "FalconX Credit Facility · nFXCF",
    stablecoin: true,
    campaign: {
      provider: "Binance Wallet",
      name: "RWA Earn Season",
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: "2027-01-29T23:59:59.000Z",
      url: "https://www.binance.com/en/events/rwa-season-defi",
      reward: "$50K BNB boosted APR",
      minimum: "100 USDC",
    },
  },
  {
    poolId: "3e78432a-f58b-46b2-ba69-1b446efc3e21",
    symbol: "USDT",
    market: "Unitas USDT Pool · sUSDu",
    stablecoin: true,
    campaign: {
      provider: "Binance Wallet",
      name: "Unitas Booster Earn Season 4",
      startsAt: "2026-12-11T00:00:00.000Z",
      endsAt: "2027-01-24T23:59:59.000Z",
      url: "https://www.binance.com/en/events/booster-unitas",
      reward: "$100K UP boosted APR",
      minimum: "100 USDT",
    },
  },
  {
    poolId: "c8fd570f-2b68-5e83-8bb1-74932b972b28",
    symbol: "USDT",
    assetLabel: "USDT → sUSDD",
    market: "USDD Strategy",
    stablecoin: true,
    campaign: {
      provider: "Binance Wallet",
      name: "USDD Strategy Season 10",
      startsAt: "2026-12-16T00:00:00.000Z",
      endsAt: "2027-02-03T23:59:59.000Z",
      url: "https://www.binance.com/en/square/post/397667822662505",
      reward: "$500K USDD boosted APR",
      minimum: "100 USDT",
    },
  },
  {
    poolId: "f179ea6c-3345-432f-b727-9e68e7881105",
    campaign: {
      provider: "Binance Wallet",
      name: "TRON Carnival Season 4",
      startsAt: "2026-12-03T00:00:00.000Z",
      endsAt: "2027-02-01T00:00:00.000Z",
      url: "https://www.binance.com/en/square/post/393717989234226",
      reward: "$1.5M TRX & USDD boosted APR",
    },
  },
];

export function isCampaignActive(
  campaign: Campaign,
  now: Date = new Date()
): boolean {
  const startsAt = Date.parse(campaign.startsAt);
  const endsAt = Date.parse(campaign.endsAt);
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt)) return false;
  const time = now.getTime();
  return time >= startsAt && time <= endsAt;
}
