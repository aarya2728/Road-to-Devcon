#!/usr/bin/env node
import { Command } from 'commander';
import { runEventWatcher } from '../event-watcher/watcher.js';

const program = new Command();

program
  .name('watch-events')
  .description('Polls event logs with eth_getLogs, handling block range slicing, state persistence, deduplication, and chain reorgs.')
  .argument('<contractAddress>', 'Target smart contract address (e.g. 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 for USDC)')
  .option('-e, --event-sig <signature>', 'Event signature string (default: Transfer(address,address,uint256))')
  .option('-t, --topic0 <topic>', 'Raw topic0 hex string')
  .option('-k, --api-key <key>', 'Alchemy API Key (or set ALCHEMY_API_KEY env var)')
  .option('-n, --network <network>', 'Network name (default: eth-mainnet)')
  .option('-f, --from-block <block>', 'Starting block number', parseInt)
  .option('-i, --interval <ms>', 'Polling interval in milliseconds (default: 5000)', parseInt)
  .option('-c, --checkpoint <path>', 'Checkpoint file path (default: ./checkpoint.json)')
  .option('--once', 'Run a single polling pass and exit')
  .action(async (contractAddress, options) => {
    try {
      await runEventWatcher({
        contractAddress,
        eventSignature: options.eventSig,
        topic0: options.topic0,
        apiKey: options.apiKey,
        network: options.network,
        fromBlock: options.fromBlock,
        pollIntervalMs: options.interval,
        checkpointFile: options.checkpoint,
        once: options.once,
      });
    } catch (err: any) {
      console.error(`Error: ${err.message || String(err)}`);
      process.exit(1);
    }
  });

program.parse(process.argv);
