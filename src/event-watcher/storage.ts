import fs from 'fs';
import path from 'path';
import { WatcherCheckpoint } from './types.js';

export class CheckpointStorage {
  private filePath: string;

  constructor(filePath: string = './checkpoint.json') {
    this.filePath = path.resolve(process.cwd(), filePath);
  }

  public load(defaultAddress: string, defaultTopic: string, defaultFromBlock: number): WatcherCheckpoint {
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const data = JSON.parse(raw);
        return {
          contractAddress: data.contractAddress || defaultAddress,
          eventSignature: data.eventSignature || '',
          topic0: data.topic0 || defaultTopic,
          lastProcessedBlock: data.lastProcessedBlock || defaultFromBlock,
          lastUpdatedTime: data.lastUpdatedTime || new Date().toISOString(),
          blockHashHistory: data.blockHashHistory || {},
          seenLogKeys: Array.isArray(data.seenLogKeys) ? data.seenLogKeys : [],
        };
      } catch (err) {
        console.warn(`[CheckpointStorage] Could not parse checkpoint file at ${this.filePath}. Starting fresh.`);
      }
    }

    return {
      contractAddress: defaultAddress,
      eventSignature: '',
      topic0: defaultTopic,
      lastProcessedBlock: defaultFromBlock,
      lastUpdatedTime: new Date().toISOString(),
      blockHashHistory: {},
      seenLogKeys: [],
    };
  }

  public save(checkpoint: WatcherCheckpoint): void {
    checkpoint.lastUpdatedTime = new Date().toISOString();

    // Limit block hash history and seenLogKeys to last 1000 items to keep file lean
    const blockNums = Object.keys(checkpoint.blockHashHistory).map(Number).sort((a, b) => b - a);
    if (blockNums.length > 500) {
      const keep = blockNums.slice(0, 500);
      const newHashHistory: Record<number, string> = {};
      keep.forEach(bn => {
        newHashHistory[bn] = checkpoint.blockHashHistory[bn];
      });
      checkpoint.blockHashHistory = newHashHistory;
    }

    if (checkpoint.seenLogKeys.length > 2000) {
      checkpoint.seenLogKeys = checkpoint.seenLogKeys.slice(-2000);
    }

    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(this.filePath, JSON.stringify(checkpoint, null, 2), 'utf-8');
  }
}
