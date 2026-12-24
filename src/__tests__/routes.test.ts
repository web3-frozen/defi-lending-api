import { describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import { PoolCache } from "../services/cache.js";
import { createPoolRouter } from "../routes/pools.js";
import { createHealthRouter } from "../routes/health.js";
import type { Pool } from "../types/index.js";

const mockPools: Pool[] = [
  {
    id: "pool-1",
    chain: "ethereum",
    project: "aave-v3",
    symbol: "USDC",
    tvl: 2_000_000,
    apyBase: 3.5,
    apyReward: 0.5,
    apy: 4.0,
    apyMean30d: 4.0,
    apyBaseBorrow: 5.0,
    apyRewardBorrow: 0,
    apyBorrow: 5.0,
    ltv: 0.8,
    totalSupplyUsd: 2_000_000,
    totalBorrowUsd: 1_200_000,
    stablecoin: true,
  },
  {
    id: "pool-2",
    chain: "solana",
    project: "marginfi",
    symbol: "SOL",
    tvl: 500_000,
    apyBase: 6.0,
    apyReward: 1.0,
    apy: 7.0,
    apyMean30d: 7.0,
    apyBaseBorrow: 8.0,
    apyRewardBorrow: 0,
    apyBorrow: 8.0,
    ltv: 0.65,
    totalSupplyUsd: 500_000,
    totalBorrowUsd: 200_000,
    stablecoin: false,
  },
  {
    id: "pool-3",
    chain: "ethereum",
    project: "compound-v3",
    symbol: "ETH",
    tvl: 1_500_000,
    apyBase: 2.0,
    apyReward: 0.3,
    apy: 2.3,
    apyMean30d: 2.3,
    apyBaseBorrow: 4.5,
    apyRewardBorrow: 0,
    apyBorrow: 4.5,
    ltv: 0.75,
    totalSupplyUsd: 1_500_000,
    totalBorrowUsd: 800_000,
    stablecoin: false,
  },
  {
    id: "pool-4",
    chain: "ethereum",
    project: "aave-v3",
    symbol: "WETH",
    tvl: 1_000_000,
    apyBase: 1.5,
    apyReward: 0,
    apy: 1.5,
    apyMean30d: 1.5,
    apyBaseBorrow: 2.5,
    apyRewardBorrow: 0,
    apyBorrow: 2.5,
    ltv: 0.8,
    totalSupplyUsd: 1_000_000,
    totalBorrowUsd: 500_000,
    stablecoin: false,
  },
];

function createTestApp() {
  const cache = new PoolCache(60_000, async () => mockPools);
  const app = express();
  app.use(createHealthRouter(cache));
  app.use("/api", createPoolRouter(cache));
  return app;
}

describe("Pool Routes", () => {
  const app = createTestApp();

  it("GET /api/pools returns all pools sorted by TVL desc", async () => {
    const res = await request(app).get("/api/pools");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(4);
    expect(res.body.data[0].tvl).toBeGreaterThanOrEqual(res.body.data[1].tvl);
  });

  it("GET /api/pools?chain=ethereum filters by chain", async () => {
    const res = await request(app).get("/api/pools?chain=ethereum");
    expect(res.status).toBe(200);
    expect(res.body.data.every((p: Pool) => p.chain === "ethereum")).toBe(true);
    expect(res.body.data).toHaveLength(3);
  });

  it("GET /api/pools?sort=apy&order=asc sorts ascending", async () => {
    const res = await request(app).get("/api/pools?sort=apy&order=asc");
    expect(res.status).toBe(200);
    expect(res.body.data[0].apy).toBeLessThanOrEqual(res.body.data[1].apy);
  });

  it("GET /api/pools?sort=apyMean30d&order=asc sorts by 30-day average", async () => {
    const res = await request(app).get("/api/pools?sort=apyMean30d&order=asc");
    expect(res.status).toBe(200);
    expect(res.body.data[0].apyMean30d).toBeLessThanOrEqual(
      res.body.data[1].apyMean30d
    );
    expect(res.body.data[0].symbol).toBe("WETH");
  });

  it("GET /api/pools?limit=1 limits results", async () => {
    const res = await request(app).get("/api/pools?limit=1");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it("GET /api/pools?minTvl=1000000 filters by minimum TVL", async () => {
    const res = await request(app).get("/api/pools?minTvl=1000000");
    expect(res.status).toBe(200);
    expect(res.body.data.every((p: Pool) => p.tvl >= 1_000_000)).toBe(true);
  });

  it("GET /api/pools?symbol=usdc filters by asset name", async () => {
    const res = await request(app).get("/api/pools?symbol=usdc");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].symbol).toBe("USDC");
  });

  it("GET /api/pools with repeated symbols params keeps multiple assets", async () => {
    const res = await request(app).get("/api/pools?symbols=usdc&symbols=eth");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.map((p: Pool) => p.symbol).sort()).toEqual(["ETH", "USDC"]);
  });

  it("GET /api/pools accepts comma-separated symbols with exact matching", async () => {
    const res = await request(app).get("/api/pools?symbols=usdc,eth");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.map((p: Pool) => p.symbol).sort()).toEqual(["ETH", "USDC"]);
    expect(res.body.data.some((p: Pool) => p.symbol === "WETH")).toBe(false);
  });

  it("GET /api/pools?stablecoin=true keeps stablecoins only", async () => {
    const res = await request(app).get("/api/pools?stablecoin=true");
    expect(res.status).toBe(200);
    expect(res.body.data.every((p: Pool) => p.stablecoin)).toBe(true);
    expect(res.body.data).toHaveLength(1);
  });

  it("GET /api/pools?stablecoin=false excludes stablecoins", async () => {
    const res = await request(app).get("/api/pools?stablecoin=false");
    expect(res.status).toBe(200);
    expect(res.body.data.every((p: Pool) => !p.stablecoin)).toBe(true);
    expect(res.body.data).toHaveLength(3);
  });

  it("GET /api/symbols returns asset counts", async () => {
    const res = await request(app).get("/api/symbols");
    expect(res.status).toBe(200);
    expect(res.body.data.some((item: { symbol: string; poolCount: number }) => item.symbol === "USDC" && item.poolCount === 1)).toBe(true);
  });

  it("GET /api/chains returns chain info", async () => {
    const res = await request(app).get("/api/chains");
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0]).toHaveProperty("name");
    expect(res.body.data[0]).toHaveProperty("poolCount");
  });

  it("GET /api/protocols returns protocol info", async () => {
    const res = await request(app).get("/api/protocols");
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0]).toHaveProperty("name");
    expect(res.body.data[0]).toHaveProperty("totalTvl");
  });
});

describe("Vault and campaign filters", () => {
  const poolsWithVaults: Pool[] = [
    ...mockPools,
    {
      id: "vault-1",
      chain: "solana",
      project: "jupiter-lend",
      symbol: "USDGO",
      market: "Earn",
      kind: "vault",
      tvl: 1_000_000,
      apyBase: 9.65,
      apyReward: null,
      apy: 9.65,
      apyMean30d: 9.5,
      apyBaseBorrow: null,
      apyRewardBorrow: null,
      apyBorrow: 0,
      ltv: 0,
      totalSupplyUsd: 1_000_000,
      totalBorrowUsd: 0,
      stablecoin: true,
    },
    {
      id: "campaign-1",
      chain: "ethereum",
      project: "ember",
      symbol: "USDC",
      market: "Bitwise Premium+ RWA",
      kind: "vault",
      campaign: {
        provider: "Binance Wallet",
        name: "RWA Earn Season",
        startsAt: "2026-12-01T00:00:00.000Z",
        endsAt: "2027-01-29T23:59:59.000Z",
        url: "https://www.binance.com/en/events/rwa-season-defi",
        reward: "$300K USDC boosted APR",
      },
      tvl: 30_000_000,
      apyBase: 8.9,
      apyReward: null,
      apy: 8.9,
      apyMean30d: 10.3,
      apyBaseBorrow: null,
      apyRewardBorrow: null,
      apyBorrow: 0,
      ltv: 0,
      totalSupplyUsd: 30_000_000,
      totalBorrowUsd: 0,
      stablecoin: true,
    },
  ];

  const app = express();
  const cache = new PoolCache(60_000, async () => poolsWithVaults);
  app.use("/api", createPoolRouter(cache));

  it("filters vaults with kind=vault", async () => {
    const res = await request(app).get("/api/pools?kind=vault");
    expect(res.status).toBe(200);
    expect(res.body.data.map((p: Pool) => p.id).sort()).toEqual(["campaign-1", "vault-1"]);
  });

  it("filters lending markets with kind=lending", async () => {
    const res = await request(app).get("/api/pools?kind=lending");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(4);
    expect(res.body.data.every((p: Pool) => (p.kind ?? "lending") === "lending")).toBe(true);
  });

  it("filters campaigns with campaign=true", async () => {
    const res = await request(app).get("/api/pools?campaign=true");
    expect(res.status).toBe(200);
    expect(res.body.data.map((p: Pool) => p.id)).toEqual(["campaign-1"]);
    expect(res.body.data[0].campaign.provider).toBe("Binance Wallet");
  });

  it("excludes campaigns with campaign=false", async () => {
    const res = await request(app).get("/api/pools?campaign=false");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.data.every((p: Pool) => !p.campaign)).toBe(true);
  });

  it("sorts vaults without a borrow market last when sorting by borrow rate", async () => {
    const res = await request(app).get("/api/pools?sort=apyBorrow&order=asc");
    expect(res.status).toBe(200);
    expect(res.body.data.slice(-2).every((p: Pool) => p.apyBaseBorrow == null)).toBe(true);
  });
});

describe("Health Routes", () => {
  it("GET /healthz returns ok", async () => {
    const cache = new PoolCache(60_000, async () => []);
    const app = express();
    app.use(createHealthRouter(cache));

    const res = await request(app).get("/healthz");
    expect(res.status).toBe(200);
    expect(res.text).toBe("ok");
  });

  it("GET /readyz returns 503 when not ready", async () => {
    const cache = new PoolCache(60_000, async () => []);
    const app = express();
    app.use(createHealthRouter(cache));

    const res = await request(app).get("/readyz");
    expect(res.status).toBe(503);
  });
});
