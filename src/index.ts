#!/usr/bin/env node
import { Command } from 'commander';
import { fetchCompleteWalletHistory } from './wallet-explainer/explainer.js';
import { formatWalletHistoryTable } from './wallet-explainer/formatter.js';
import { fetchMultiChainPortfolio } from './multichain-portfolio/portfolio.js';
import { formatPortfolioTable } from './multichain-portfolio/formatter.js';
import { runEventWatcher } from './event-watcher/watcher.js';

const program = new Command();

program
  .name('road-to-devcon')
  .description('Comprehensive Onchain CLI Toolkit for Road to Devcon I challenges')
  .version('1.0.0');

// Command 1: explain-wallet
program
  .command('explain-wallet')
  .alias('explain')
  .description('Query full paginated transfer history (external, internal, erc20, erc721, erc1155)')
  .argument('<address>', 'Wallet address or ENS name')
  .option('-k, --api-key <key>', 'Alchemy API Key')
  .option('-n, --network <network>', 'Network name (default: eth-mainnet)')
  .option('-m, --max-pages <number>', 'Maximum pagination pages', parseInt)
  .option('-s, --sort <order>', 'Sort order: asc or desc', 'desc')
  .option('--json', 'Output raw JSON')
  .action(async (address, options) => {
    const summary = await fetchCompleteWalletHistory(address, options);
    if (options.json) console.log(JSON.stringify(summary, null, 2));
    else console.log(formatWalletHistoryTable(summary));
  });

// Command 2: multichain-portfolio
program
  .command('multichain-portfolio')
  .alias('portfolio')
  .description('Fetch multi-chain balances with pricing and partial-failure warnings')
  .argument('<address>', 'Wallet address or ENS name')
  .option('-k, --api-key <key>', 'Alchemy API Key')
  .option('-c, --chains <chains...>', 'List of chain networks')
  .option('--json', 'Output raw JSON')
  .action(async (address, options) => {
    const summary = await fetchMultiChainPortfolio(address, options);
    if (options.json) console.log(JSON.stringify(summary, null, 2));
    else console.log(formatPortfolioTable(summary));
  });

// Command 3: watch-events
program
  .command('watch-events')
  .alias('watch')
  .description('Poll event logs with eth_getLogs, checkpointing, and reorg safety')
  .argument('<contractAddress>', 'Target smart contract address')
  .option('-e, --event-sig <signature>', 'Event signature (e.g. Transfer(address,address,uint256))')
  .option('-t, --topic0 <topic>', 'Raw topic0 hex string')
  .option('-k, --api-key <key>', 'Alchemy API Key')
  .option('-n, --network <network>', 'Network name')
  .option('-f, --from-block <block>', 'Starting block number', parseInt)
  .option('-i, --interval <ms>', 'Polling interval in ms', parseInt)
  .option('-c, --checkpoint <path>', 'Checkpoint file path')
  .option('--once', 'Run a single pass and exit')
  .action(async (contractAddress, options) => {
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
  });

program.parse(process.argv);
