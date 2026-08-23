#!/usr/bin/env node
import { Command } from 'commander';
import { fetchCompleteWalletHistory } from '../wallet-explainer/explainer.js';
import { formatWalletHistoryTable } from '../wallet-explainer/formatter.js';

const program = new Command();

program
  .name('explain-wallet')
  .description('Queries full historical activity for an address using Alchemy Transfers API with exhaustive pagination and explicit category coverage.')
  .argument('<address>', 'Ethereum wallet address or ENS name (e.g. vitalik.eth)')
  .option('-k, --api-key <key>', 'Alchemy API Key (or set ALCHEMY_API_KEY env var)')
  .option('-n, --network <network>', 'Network name (default: eth-mainnet)')
  .option('-m, --max-pages <number>', 'Maximum pagination pages to fetch (default: unlimited/full drain)', parseInt)
  .option('-s, --sort <order>', 'Sort order: asc (oldest first) or desc (newest first)', 'desc')
  .option('--json', 'Output raw JSON summary')
  .action(async (address, options) => {
    try {
      const summary = await fetchCompleteWalletHistory(address, {
        apiKey: options.apiKey,
        network: options.network,
        maxPages: options.maxPages,
        sortOrder: options.sort as 'asc' | 'desc',
        json: options.json,
      });

      if (options.json) {
        console.log(JSON.stringify(summary, null, 2));
      } else {
        console.log(formatWalletHistoryTable(summary));
      }
    } catch (err: any) {
      console.error(`Error: ${err.message || String(err)}`);
      process.exit(1);
    }
  });

program.parse(process.argv);
