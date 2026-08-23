import Table from 'cli-table3';
import chalk from 'chalk';
import { TransferFetchSummary, FormattedTransfer } from './types.js';

export function formatWalletHistoryTable(summary: TransferFetchSummary): string {
  const lines: string[] = [];

  lines.push('');
  lines.push(chalk.bold.cyan('================================================================================'));
  lines.push(chalk.bold.green(`  WALLET ACTIVITY HISTORY: ${summary.address}`));
  if (summary.resolvedAddress.toLowerCase() !== summary.address.toLowerCase()) {
    lines.push(chalk.gray(`  Resolved Address: ${summary.resolvedAddress}`));
  }
  lines.push(chalk.bold.cyan('================================================================================'));
  lines.push(
    `  Total Transfers: ${chalk.bold.white(summary.totalTransfers)}  (` +
    `${chalk.green(`IN: ${summary.inCount}`)} | ` +
    `${chalk.red(`OUT: ${summary.outCount}`)} | ` +
    `${chalk.yellow(`SELF: ${summary.selfCount}`)}` +
    `)`
  );
  lines.push(`  Categories Queried: ${chalk.cyan(summary.categoriesQueried.join(', '))}`);
  lines.push(`  Pages Drained: Sent (${summary.pagesSentFetched}), Received (${summary.pagesReceivedFetched})`);
  lines.push(chalk.bold.cyan('--------------------------------------------------------------------------------'));
  lines.push('');

  if (summary.transfers.length === 0) {
    lines.push(chalk.yellow('No transfers found for this address.'));
    return lines.join('\n');
  }

  const table = new Table({
    head: [
      chalk.bold.white('Date/Time'),
      chalk.bold.white('Dir'),
      chalk.bold.white('Category'),
      chalk.bold.white('Asset / Token ID'),
      chalk.bold.white('Amount / Value'),
      chalk.bold.white('Counterparty'),
      chalk.bold.white('Tx Hash'),
    ],
    colWidths: [22, 6, 10, 18, 16, 16, 16],
    wordWrap: true,
  });

  summary.transfers.slice(0, 100).forEach((t: FormattedTransfer) => {
    let dirColored = chalk.bold(t.direction);
    if (t.direction === 'IN') dirColored = chalk.bold.green('IN');
    else if (t.direction === 'OUT') dirColored = chalk.bold.red('OUT');
    else if (t.direction === 'SELF') dirColored = chalk.bold.yellow('SELF');

    const formattedDate = t.timestamp ? new Date(t.timestamp).toISOString().replace('T', ' ').substring(0, 19) : `Block #${t.blockNum}`;

    let assetStr = t.asset || 'ETH';
    if (t.tokenId) {
      assetStr = `${assetStr} #${t.tokenId.length > 8 ? t.tokenId.substring(0, 6) + '...' : t.tokenId}`;
    }

    let valStr = t.value !== null ? t.value.toFixed(4) : 'N/A';

    const shortCp = t.counterparty ? `${t.counterparty.substring(0, 6)}...${t.counterparty.substring(t.counterparty.length - 4)}` : 'N/A';
    const shortHash = t.hash ? `${t.hash.substring(0, 6)}...${t.hash.substring(t.hash.length - 4)}` : 'N/A';

    table.push([
      formattedDate,
      dirColored,
      t.category,
      assetStr,
      valStr,
      shortCp,
      shortHash,
    ]);
  });

  lines.push(table.toString());
  if (summary.transfers.length > 100) {
    lines.push(chalk.gray(`\n... and ${summary.transfers.length - 100} more transactions (use --json for full raw export).`));
  }

  return lines.join('\n');
}
