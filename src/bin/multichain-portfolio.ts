#!/usr/bin/env node
import { Command } from 'commander';
import { fetchMultiChainPortfolio } from '../multichain-portfolio/portfolio.js';
import { formatPortfolioTable } from '../multichain-portfolio/formatter.js';

const program = new Command();

program
  .name('multichain-portfolio')
  .description('Fetches multi-chain token holdings & pricing with explicit partial-failure detection and warnings.')
  .argument('<address>', 'Ethereum wallet address or ENS name (e.g. vitalik.eth)')
  .option('-k, --api-key <key>', 'Alchemy API Key (or set ALCHEMY_API_KEY env var)')
  .option('-c, --chains <chains...>', 'List of chains to query (e.g. eth-mainnet opt-mainnet arb-mainnet polygon-mainnet base-mainnet)')
  .option('--json', 'Output raw JSON summary')
  .action(async (address, options) => {
    try {
      const summary = await fetchMultiChainPortfolio(address, {
        apiKey: options.apiKey,
        chains: options.chains,
        json: options.json,
      });

      if (options.json) {
        console.log(JSON.stringify(summary, null, 2));
      } else {
        console.log(formatPortfolioTable(summary));
      }
    } catch (err: any) {
      console.error(`Error: ${err.message || String(err)}`);
      process.exit(1);
    }
  });

program.parse(process.argv);
