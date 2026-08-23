import Table from 'cli-table3';
import chalk from 'chalk';
import { MultiChainPortfolioSummary, ChainPortfolioResult, TokenBalanceItem } from './types.js';

export function formatPortfolioTable(summary: MultiChainPortfolioSummary): string {
  const lines: string[] = [];

  lines.push('');
  lines.push(chalk.bold.cyan('================================================================================'));
  lines.push(chalk.bold.green(`  MULTI-CHAIN PORTFOLIO SUMMARY: ${summary.address}`));
  if (summary.resolvedAddress.toLowerCase() !== summary.address.toLowerCase()) {
    lines.push(chalk.gray(`  Resolved Address: ${summary.resolvedAddress}`));
  }
  lines.push(chalk.bold.cyan('================================================================================'));

  // PARTIAL FAILURE WARNING HEADER
  if (!summary.isComplete) {
    lines.push('');
    lines.push(chalk.bold.bgRed.white('  ⚠️  WARNING: INCOMPLETE PORTFOLIO DATA (PARTIAL FAILURE DETECTED)  '));
    lines.push(chalk.bold.red('  The total portfolio valuation below is INCOMPLETE and under-reported.'));
    lines.push(chalk.red('  Failed chain RPC queries:'));
    summary.failedChains.forEach(fc => {
      lines.push(chalk.red(`    • ${chalk.bold(fc.chain)}: ${fc.error}`));
    });
    lines.push('');
  } else {
    lines.push(chalk.green('  Status: All chain requests completed successfully. ✓'));
  }

  lines.push(
    `  Total Portfolio Valuation: ${chalk.bold.yellow(`$${summary.totalValueUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)}`
  );
  lines.push(chalk.bold.cyan('--------------------------------------------------------------------------------'));
  lines.push('');

  // Per-Chain Summary Table
  const chainTable = new Table({
    head: [
      chalk.bold.white('Chain Network'),
      chalk.bold.white('Status'),
      chalk.bold.white('Tokens Found'),
      chalk.bold.white('Chain Value (USD)'),
    ],
    colWidths: [22, 16, 16, 22],
  });

  summary.chainBreakdown.forEach((cb: ChainPortfolioResult) => {
    const statusStr = cb.success ? chalk.green('SUCCESS ✓') : chalk.red('FAILED ✖');
    const valStr = cb.success
      ? `$${cb.chainTotalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : chalk.red('ERROR');

    chainTable.push([cb.chain, statusStr, cb.tokenCount, valStr]);
  });

  lines.push(chalk.bold.white('Chain Summary Breakdown:'));
  lines.push(chainTable.toString());
  lines.push('');

  // Detailed Token Breakdown
  lines.push(chalk.bold.white('Detailed Holdings:'));
  const tokenTable = new Table({
    head: [
      chalk.bold.white('Chain'),
      chalk.bold.white('Asset'),
      chalk.bold.white('Balance'),
      chalk.bold.white('Price (USD)'),
      chalk.bold.white('Value (USD)'),
    ],
    colWidths: [18, 14, 18, 14, 18],
  });

  let tokenCount = 0;
  summary.chainBreakdown.forEach(cb => {
    if (cb.success && cb.tokens.length > 0) {
      cb.tokens.forEach((t: TokenBalanceItem) => {
        tokenCount++;
        const priceStr = t.priceUsd !== null ? `$${t.priceUsd.toFixed(2)}` : 'N/A';
        const valStr = t.valueUsd !== null ? `$${t.valueUsd.toFixed(2)}` : 'N/A';

        tokenTable.push([
          t.chain,
          t.symbol,
          t.formattedBalance.toLocaleString('en-US', { maximumFractionDigits: 4 }),
          priceStr,
          valStr,
        ]);
      });
    }
  });

  if (tokenCount > 0) {
    lines.push(tokenTable.toString());
  } else {
    lines.push(chalk.yellow('No active token balances found on successful chains.'));
  }

  return lines.join('\n');
}
