import { ethers } from 'ethers';
import chalk from 'chalk';
import { getAlchemyClient, getNetworkEnum, DEFAULT_ALCHEMY_KEY } from '../utils/alchemy.js';
import { CheckpointStorage } from './storage.js';
import { WatcherOptions, LogItem, WatcherCheckpoint } from './types.js';

export async function runEventWatcher(
  options: WatcherOptions,
  onLogCallback?: (log: LogItem) => void
): Promise<void> {
  const apiKey = options.apiKey || process.env.ALCHEMY_API_KEY || DEFAULT_ALCHEMY_KEY;
  const networkEnum = options.network ? getNetworkEnum(options.network) : undefined;
  const alchemy = getAlchemyClient({ apiKey, network: networkEnum });

  const contractAddress = options.contractAddress.toLowerCase();
  
  // Calculate topic0 from event signature if provided, or use raw topic0
  let topic0 = options.topic0;
  if (!topic0 && options.eventSignature) {
    topic0 = ethers.id(options.eventSignature);
  }
  if (!topic0) {
    // Default USDC Transfer topic
    topic0 = ethers.id('Transfer(address,address,uint256)');
  }

  const storage = new CheckpointStorage(options.checkpointFile || './checkpoint.json');
  const latestChainBlock = await alchemy.core.getBlockNumber();

  const startBlock = options.fromBlock !== undefined ? options.fromBlock : latestChainBlock - 20;
  const checkpoint = storage.load(contractAddress, topic0, startBlock);

  const seenLogKeysSet = new Set<string>(checkpoint.seenLogKeys);

  console.log(chalk.bold.cyan('================================================================================'));
  console.log(chalk.bold.green('  ONCHAIN EVENT WATCHER STARTED'));
  console.log(chalk.bold.cyan('================================================================================'));
  console.log(`  Contract Address: ${chalk.bold.white(contractAddress)}`);
  console.log(`  Topic0:           ${chalk.bold.white(topic0)}`);
  console.log(`  Starting Block:   ${chalk.bold.yellow(checkpoint.lastProcessedBlock + 1)}`);
  console.log(`  Current Head:     ${chalk.bold.yellow(latestChainBlock)}`);
  console.log(chalk.bold.cyan('--------------------------------------------------------------------------------\n'));

  const pollCycle = async (): Promise<number> => {
    try {
      const currentHead = await alchemy.core.getBlockNumber();
      const safeHead = currentHead - (options.confirmationBlocks || 0);

      if (safeHead <= checkpoint.lastProcessedBlock) {
        return 0; // Already up to date
      }

      // Check for reorg at lastProcessedBlock
      if (checkpoint.lastProcessedBlock > 0 && checkpoint.blockHashHistory[checkpoint.lastProcessedBlock]) {
        try {
          const expectedHash = checkpoint.blockHashHistory[checkpoint.lastProcessedBlock];
          const actualBlock = await alchemy.core.getBlock(checkpoint.lastProcessedBlock);
          if (actualBlock && actualBlock.hash !== expectedHash) {
            console.warn(
              chalk.bold.red(
                `\n⚠️  REORG DETECTED at Block #${checkpoint.lastProcessedBlock}! Expected ${expectedHash.slice(0, 10)}, got ${actualBlock.hash.slice(0, 10)}.`
              )
            );
            // Roll back 5 blocks to safety ancestor
            const rollbackBlock = Math.max(0, checkpoint.lastProcessedBlock - 5);
            console.warn(chalk.yellow(`Rolling back checkpoint to Block #${rollbackBlock}...`));
            checkpoint.lastProcessedBlock = rollbackBlock;
            storage.save(checkpoint);
            return 0;
          }
        } catch {
          // Ignore transient error fetching block
        }
      }

      const fromBlock = checkpoint.lastProcessedBlock + 1;
      const toBlock = Math.min(safeHead, fromBlock + (options.maxBlockChunk || 2000));

      // Fetch logs with range auto-slicing
      const logs = await fetchLogsWithRangeSlicing(alchemy, contractAddress, topic0, fromBlock, toBlock);

      let newLogCount = 0;
      for (const log of logs) {
        const logKey = `${log.transactionHash}-${log.index}`;
        if (!seenLogKeysSet.has(logKey)) {
          seenLogKeysSet.add(logKey);
          checkpoint.seenLogKeys.push(logKey);
          newLogCount++;

          const formattedLog: LogItem = {
            blockNumber: log.blockNumber,
            blockHash: log.blockHash,
            transactionHash: log.transactionHash,
            logIndex: log.index,
            address: log.address,
            topics: log.topics,
            data: log.data,
          };

          if (onLogCallback) {
            onLogCallback(formattedLog);
          } else {
            console.log(
              `${chalk.green('[EVENT MATCH]')} Block #${log.blockNumber} | Tx: ${log.transactionHash.slice(0, 12)}... | LogIndex: ${log.index}`
            );
          }
        }
      }

      // Record block hash for reorg tracking
      try {
        const toBlockData = await alchemy.core.getBlock(toBlock);
        if (toBlockData && toBlockData.hash) {
          checkpoint.blockHashHistory[toBlock] = toBlockData.hash;
        }
      } catch {
        // Non-critical block hash recording
      }

      // Advance checkpoint block gaplessly
      checkpoint.lastProcessedBlock = toBlock;
      storage.save(checkpoint);

      return newLogCount;
    } catch (err: any) {
      console.error(chalk.red(`[Watcher Error]: ${err.message || String(err)}`));
      return 0;
    }
  };

  // Run first poll cycle immediately
  await pollCycle();

  if (options.once) {
    console.log(chalk.green('\n[Watcher] Finished single execution run. Checkpoint saved.'));
    return;
  }

  // Continuous polling loop
  const interval = options.pollIntervalMs || 5000;
  console.log(chalk.gray(`\nPolling for new blocks every ${interval / 1000}s... (Press Ctrl+C to stop)`));

  setInterval(async () => {
    await pollCycle();
  }, interval);
}

// Helper to fetch logs with automatic block range bisection on RPC range limit error
async function fetchLogsWithRangeSlicing(
  alchemy: any,
  address: string,
  topic0: string,
  fromBlock: number,
  toBlock: number
): Promise<any[]> {
  try {
    const logs = await alchemy.core.getLogs({
      address,
      topics: [topic0],
      fromBlock: ethers.toBeHex(fromBlock),
      toBlock: ethers.toBeHex(toBlock),
    });
    return logs;
  } catch (err: any) {
    const msg = (err.message || String(err)).toLowerCase();
    if (msg.includes('range') || msg.includes('limit') || msg.includes('more than') || msg.includes('too large') || fromBlock < toBlock) {
      // Bisect range in half
      const mid = Math.floor((fromBlock + toBlock) / 2);
      console.warn(chalk.yellow(`[Range Slicing] Block range [${fromBlock}, ${toBlock}] too large. Slicing into [${fromBlock}, ${mid}] and [${mid + 1}, ${toBlock}].`));
      
      const part1 = await fetchLogsWithRangeSlicing(alchemy, address, topic0, fromBlock, mid);
      const part2 = await fetchLogsWithRangeSlicing(alchemy, address, topic0, mid + 1, toBlock);
      return [...part1, ...part2];
    }
    throw err;
  }
}
