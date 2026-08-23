export interface LogItem {
  blockNumber: number;
  blockHash: string;
  transactionHash: string;
  logIndex: number;
  address: string;
  topics: string[];
  data: string;
}

export interface WatcherCheckpoint {
  contractAddress: string;
  eventSignature: string;
  topic0: string;
  lastProcessedBlock: number;
  lastUpdatedTime: string;
  blockHashHistory: Record<number, string>; // blockNumber -> blockHash
  seenLogKeys: string[]; // transactionHash-logIndex
}

export interface WatcherOptions {
  apiKey?: string;
  network?: string;
  contractAddress: string;
  eventSignature?: string;
  topic0?: string;
  fromBlock?: number;
  pollIntervalMs?: number;
  checkpointFile?: string;
  confirmationBlocks?: number;
  maxBlockChunk?: number;
  once?: boolean;
}
