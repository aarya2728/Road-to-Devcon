export interface TokenBalanceItem {
  chain: string;
  contractAddress: string;
  symbol: string;
  name: string;
  decimals: number;
  rawBalance: string;
  formattedBalance: number;
  priceUsd: number | null;
  valueUsd: number | null;
}

export interface ChainPortfolioResult {
  chain: string;
  success: boolean;
  error?: string;
  tokenCount: number;
  chainTotalUsd: number;
  tokens: TokenBalanceItem[];
}

export interface MultiChainPortfolioSummary {
  address: string;
  resolvedAddress: string;
  totalValueUsd: number;
  isComplete: boolean;
  failedChains: { chain: string; error: string }[];
  successfulChains: string[];
  chainBreakdown: ChainPortfolioResult[];
}

export interface MultiChainOptions {
  apiKey?: string;
  chains?: string[];
  json?: boolean;
}
