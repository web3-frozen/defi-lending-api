export type PoolKind = "lending" | "vault";

export interface Campaign {
  provider: string;
  name: string;
  startsAt: string;
  endsAt: string;
  url: string;
  reward?: string;
  minimum?: string;
}

/** Pool represents a single lending market or supply-only vault from a DeFi protocol. */
export interface Pool {
  id: string;
  chain: string;
  project: string;
  protocolName?: string;
  protocolUrl?: string;
  protocolTwitter?: string;
  protocolGithub?: string;
  symbol: string;
  assetLabel?: string;
  market?: string;
  kind?: PoolKind;
  campaign?: Campaign;
  tvl: number;
  apyBase: number | null;
  apyReward: number | null;
  apy: number;
  apyMean30d?: number | null;
  apyBaseBorrow: number | null;
  apyRewardBorrow: number | null;
  apyBorrow: number;
  ltv: number;
  totalSupplyUsd: number;
  totalBorrowUsd: number;
  stablecoin: boolean;
}

export interface PoolsResponse {
  data: Pool[];
  totalCount: number;
}

export interface ChainInfo {
  name: string;
  poolCount: number;
}

export interface SymbolInfo {
  symbol: string;
  poolCount: number;
}

export interface ProtocolInfo {
  name: string;
  totalTvl: number;
}

export interface QueryParams {
  chain?: string;
  project?: string;
  symbol?: string;
  symbols?: string[];
  stablecoin?: boolean;
  kind?: PoolKind;
  campaign?: boolean;
  sortBy: "tvl" | "apy" | "apyMean30d" | "apyBorrow" | "ltv";
  order: "asc" | "desc";
  limit: number;
  minTvl: number;
}

/** Raw pool shape from DeFiLlama /pools endpoint. */
export interface LlamaPool {
  pool: string;
  chain: string;
  project: string;
  symbol: string;
  poolMeta?: string | null;
  tvlUsd: number;
  apy: number | null;
  apyBase: number | null;
  apyReward: number | null;
  apyMean30d?: number | null;
  stablecoin: boolean;
}

export interface LlamaPoolsResponse {
  status: string;
  data: LlamaPool[];
}

/** Raw protocol metadata from DeFiLlama /protocols endpoint. */
export interface LlamaProtocol {
  name: string;
  slug: string;
  url?: string | null;
  twitter?: string | null;
  github?: string[] | string | null;
}

/** Raw entry from DeFiLlama /lendBorrow endpoint. */
export interface LlamaBorrowEntry {
  pool: string;
  apyBaseBorrow: number | null;
  apyRewardBorrow: number | null;
  totalSupplyUsd: number | null;
  totalBorrowUsd: number | null;
  ltv: number | null;
  borrowable: boolean | null;
}
