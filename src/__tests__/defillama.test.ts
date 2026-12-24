import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchLendingPools, isJupiterEarnVault } from "../services/defillama.js";
import { isCampaignActive } from "../services/binanceWalletCampaigns.js";
import type { LlamaPool } from "../types/index.js";

const NOW = new Date("2026-12-24T12:00:00.000Z");

const pools: LlamaPool[] = [
  {
    pool: "lending-1",
    chain: "Ethereum",
    project: "aave-v3",
    symbol: "USDC",
    poolMeta: null,
    tvlUsd: 2_000_000,
    apy: 4,
    apyBase: 3.5,
    apyReward: 0.5,
    apyMean30d: 4,
    stablecoin: true,
  },
  {
    pool: "jupiter-earn-1",
    chain: "Solana",
    project: "jupiter-lend",
    symbol: "USDGO",
    poolMeta: "Earn",
    tvlUsd: 50_000_000,
    apy: 9.65,
    apyBase: 9.65,
    apyReward: null,
    apyMean30d: 9.5,
    stablecoin: true,
  },
  {
    pool: "4baffe9f-7acf-5520-b1b1-bbe1dc09ff1c",
    chain: "Pharos",
    project: "r25",
    symbol: "USDC",
    poolMeta: "Axil Pot",
    tvlUsd: 28_000_000,
    apy: 8.9,
    apyBase: 8.9,
    apyReward: null,
    apyMean30d: 8.9,
    stablecoin: true,
  },
  {
    pool: "8f1e17de-9314-5111-aef9-fac7cdab0160",
    chain: "BSC",
    project: "plume-vaults",
    symbol: "NOPAL",
    poolMeta: null,
    tvlUsd: 89_000_000,
    apy: 10.68,
    apyBase: 10.68,
    apyReward: null,
    apyMean30d: 10.5,
    stablecoin: false,
  },
  {
    pool: "c8fd570f-2b68-5e83-8bb1-74932b972b28",
    chain: "Ethereum",
    project: "usdd",
    symbol: "SUSDD",
    poolMeta: null,
    tvlUsd: 151_000_000,
    apy: 4,
    apyBase: 4,
    apyReward: null,
    stablecoin: true,
  },
  {
    pool: "not-included",
    chain: "Ethereum",
    project: "some-dex",
    symbol: "LP",
    poolMeta: null,
    tvlUsd: 1_000_000,
    apy: 50,
    apyBase: 50,
    apyReward: null,
    stablecoin: false,
  },
];

const borrowEntries = [
  {
    pool: "lending-1",
    apyBaseBorrow: 5,
    apyRewardBorrow: 0,
    totalSupplyUsd: 2_000_000,
    totalBorrowUsd: 1_000_000,
    ltv: 0.8,
    borrowable: true,
  },
];

const protocols = [
  { name: "Aave V3", slug: "aave-v3", url: "https://aave.com" },
  { name: "Jupiter Lend", slug: "jupiter-lend", url: "https://jup.ag" },
  { name: "R25", slug: "r25", url: "https://r25.xyz" },
  { name: "Plume Vaults", slug: "plume-vaults", url: "https://plume.org" },
];

function stubFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL | Request) => {
      const href = String(url);
      if (href.endsWith("/pools")) {
        return new Response(JSON.stringify({ status: "success", data: pools }));
      }
      if (href.endsWith("/lendBorrow")) {
        return new Response(JSON.stringify(borrowEntries));
      }
      if (href.endsWith("/protocols")) {
        return new Response(JSON.stringify(protocols));
      }
      return new Response("not found", { status: 404 });
    })
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchLendingPools", () => {
  it("includes lending markets, Jupiter Earn vaults, and active campaign vaults", async () => {
    stubFetch();
    const result = await fetchLendingPools(NOW);
    const byId = new Map(result.map((pool) => [pool.id, pool]));

    expect(result).toHaveLength(5);
    expect(byId.get("lending-1")?.kind).toBe("lending");
    expect(byId.get("lending-1")?.apyBorrow).toBe(5);

    const jupiter = byId.get("jupiter-earn-1");
    expect(jupiter?.kind).toBe("vault");
    expect(jupiter?.market).toBe("Earn");
    expect(jupiter?.apyBaseBorrow).toBeNull();
    expect(jupiter?.apyBorrow).toBe(0);

    const axil = byId.get("4baffe9f-7acf-5520-b1b1-bbe1dc09ff1c");
    expect(axil?.kind).toBe("vault");
    expect(axil?.market).toBe("Axil Pot");
    expect(axil?.campaign?.name).toBe("RWA Earn Season");
    expect(axil?.campaign?.reward).toBe("$100K PROS boosted APR");

    const plume = byId.get("8f1e17de-9314-5111-aef9-fac7cdab0160");
    expect(plume?.symbol).toBe("USDT");
    expect(plume?.stablecoin).toBe(true);
    expect(plume?.market).toBe("BlackOpal LiquidStone II · nOPAL");

    const usdd = byId.get("c8fd570f-2b68-5e83-8bb1-74932b972b28");
    expect(usdd?.symbol).toBe("USDT");
    expect(usdd?.assetLabel).toBe("USDT → sUSDD");
    expect(usdd?.market).toBe("USDD Strategy");
    expect(usdd?.campaign?.name).toBe("USDD Strategy Season 10");

    expect(byId.has("not-included")).toBe(false);
  });

  it("drops campaign vaults once their campaign window has ended", async () => {
    stubFetch();
    const result = await fetchLendingPools(new Date("2028-01-01T00:00:00.000Z"));
    const ids = result.map((pool) => pool.id);

    expect(ids).toContain("lending-1");
    expect(ids).toContain("jupiter-earn-1");
    expect(ids).not.toContain("4baffe9f-7acf-5520-b1b1-bbe1dc09ff1c");
    expect(ids).not.toContain("8f1e17de-9314-5111-aef9-fac7cdab0160");
    expect(ids).not.toContain("c8fd570f-2b68-5e83-8bb1-74932b972b28");
  });
});

describe("campaign helpers", () => {
  it("recognizes Jupiter Earn poolMeta variants", () => {
    expect(isJupiterEarnVault(pools[1])).toBe(true);
    expect(
      isJupiterEarnVault({ ...pools[1], poolMeta: "Earn (Sentora Market)" })
    ).toBe(true);
    expect(isJupiterEarnVault({ ...pools[1], poolMeta: "USDGO/USDC" })).toBe(false);
  });

  it("checks campaign windows inclusively", () => {
    const campaign = {
      provider: "Binance Wallet",
      name: "Test",
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: "2026-12-31T23:59:59.000Z",
      url: "https://example.com",
    };
    expect(isCampaignActive(campaign, new Date("2026-12-01T00:00:00.000Z"))).toBe(true);
    expect(isCampaignActive(campaign, new Date("2026-12-31T23:59:59.000Z"))).toBe(true);
    expect(isCampaignActive(campaign, new Date("2027-01-01T00:00:00.000Z"))).toBe(false);
  });
});
