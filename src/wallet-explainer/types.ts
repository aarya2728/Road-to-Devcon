import { AssetTransfersCategory, AssetTransfersResult } from 'alchemy-sdk';

export interface FormattedTransfer {
  uniqueId: string;
  hash: string;
  blockNum: string;
  timestamp: string;
  category: AssetTransfersCategory | string;
  direction: 'IN' | 'OUT' | 'SELF';
  from: string;
  to: string;
  counterparty: string;
  value: number | null;
  asset: string | null;
  tokenId: string | null;
  rawContractAddress: string | null;
}

export interface WalletExplainerOptions {
  apiKey?: string;
  network?: string;
  maxPages?: number; // Optional cap if user specifies, default unlimited (full drain)
  sortOrder?: 'asc' | 'desc'; // Default asc (chronological: oldest to newest) or desc
  json?: boolean;
}

export interface TransferFetchSummary {
  address: string;
  resolvedAddress: string;
  totalTransfers: number;
  inCount: number;
  outCount: number;
  selfCount: number;
  pagesSentFetched: number;
  pagesReceivedFetched: number;
  categoriesQueried: string[];
  transfers: FormattedTransfer[];
}
