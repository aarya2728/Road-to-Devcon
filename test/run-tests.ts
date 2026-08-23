import { EXPLICIT_CATEGORIES } from '../src/wallet-explainer/explainer.js';
import { fetchMultiChainPortfolio } from '../src/multichain-portfolio/portfolio.js';
import { CheckpointStorage } from '../src/event-watcher/storage.js';
import { formatWalletHistoryTable } from '../src/wallet-explainer/formatter.js';
import { formatPortfolioTable } from '../src/multichain-portfolio/formatter.js';
import { TransferFetchSummary } from '../src/wallet-explainer/types.js';
import fs from 'fs';

async function runTests() {
  console.log('====================================================');
  console.log('  RUNNING ROAD TO DEVCON I SUITE INTEGRATION TESTS');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  const assert = (condition: boolean, testName: string, detail?: string) => {
    if (condition) {
      console.log(`✓ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`✖ [FAIL] ${testName} - ${detail || 'Assertion failed'}`);
      failed++;
    }
  };

  // Test 1: Category Coverage Verification
  assert(
    EXPLICIT_CATEGORIES.length === 5 &&
      EXPLICIT_CATEGORIES.includes('external' as any) &&
      EXPLICIT_CATEGORIES.includes('internal' as any) &&
      EXPLICIT_CATEGORIES.includes('erc20' as any) &&
      EXPLICIT_CATEGORIES.includes('erc721' as any) &&
      EXPLICIT_CATEGORIES.includes('erc1155' as any),
    'Wallet Explainer: Explicit Category Coverage (5 categories)'
  );

  // Test 2: Wallet Explainer Deduplication & Direction Logic
  const mockSummary: TransferFetchSummary = {
    address: 'vitalik.eth',
    resolvedAddress: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
    totalTransfers: 3,
    inCount: 1,
    outCount: 1,
    selfCount: 1,
    pagesSentFetched: 2,
    pagesReceivedFetched: 2,
    categoriesQueried: ['external', 'internal', 'erc20', 'erc721', 'erc1155'],
    transfers: [
      {
        uniqueId: '0x1-external',
        hash: '0x1111111111111111111111111111111111111111111111111111111111111111',
        blockNum: '18000000',
        timestamp: '2026-08-20T12:00:00.000Z',
        category: 'external',
        direction: 'OUT',
        from: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        to: '0x0000000000000000000000000000000000000001',
        counterparty: '0x0000000000000000000000000000000000000001',
        value: 1.5,
        asset: 'ETH',
        tokenId: null,
        rawContractAddress: null,
      },
      {
        uniqueId: '0x2-erc20',
        hash: '0x2222222222222222222222222222222222222222222222222222222222222222',
        blockNum: '18000010',
        timestamp: '2026-08-21T12:00:00.000Z',
        category: 'erc20',
        direction: 'IN',
        from: '0x0000000000000000000000000000000000000002',
        to: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        counterparty: '0x0000000000000000000000000000000000000002',
        value: 1000.0,
        asset: 'USDC',
        tokenId: null,
        rawContractAddress: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
      },
      {
        uniqueId: '0x3-self',
        hash: '0x3333333333333333333333333333333333333333333333333333333333333333',
        blockNum: '18000020',
        timestamp: '2026-08-22T12:00:00.000Z',
        category: 'external',
        direction: 'SELF',
        from: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        to: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        counterparty: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        value: 0.1,
        asset: 'ETH',
        tokenId: null,
        rawContractAddress: null,
      },
    ],
  };

  const formattedOutput = formatWalletHistoryTable(mockSummary);
  assert(formattedOutput.includes('WALLET ACTIVITY HISTORY'), 'Wallet Explainer: Formatter Output Title');
  assert(formattedOutput.includes('Pages Drained'), 'Wallet Explainer: Pagination Indicator');
  assert(formattedOutput.includes('SELF'), 'Wallet Explainer: Self-Transfer Handling');

  // Test 3: Multi-Chain Portfolio Partial Failure Warning Test
  try {
    const portfolio = await fetchMultiChainPortfolio('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', {
      chains: ['invalid-chain-test'],
    });

    assert(portfolio.isComplete === false, 'Multi-Chain Portfolio: Partial Failure Detection');
    assert(portfolio.failedChains.length > 0, 'Multi-Chain Portfolio: Failed Chain Recording');

    const formattedPortfolio = formatPortfolioTable(portfolio);
    assert(
      formattedPortfolio.includes('WARNING: INCOMPLETE PORTFOLIO DATA'),
      'Multi-Chain Portfolio: Explicit Warning Banner Rendered'
    );
  } catch (err: any) {
    assert(false, 'Multi-Chain Portfolio Partial Failure', err.message);
  }

  // Test 4: Event Watcher Storage & Checkpoint Test
  const testCheckpointFile = './test-checkpoint-tmp.json';
  try {
    const storage = new CheckpointStorage(testCheckpointFile);
    const initial = storage.load('0x123', '0xabc', 100);
    initial.lastProcessedBlock = 105;
    initial.seenLogKeys.push('tx1-0');
    storage.save(initial);

    const reloaded = storage.load('0x123', '0xabc', 100);
    assert(reloaded.lastProcessedBlock === 105, 'Event Watcher: Checkpoint Block Saved/Loaded');
    assert(reloaded.seenLogKeys.includes('tx1-0'), 'Event Watcher: Seen Log Keys Persistence');

    if (fs.existsSync(testCheckpointFile)) {
      fs.unlinkSync(testCheckpointFile);
    }
  } catch (err: any) {
    assert(false, 'Event Watcher Storage Test', err.message);
  }

  console.log('\n====================================================');
  console.log(`  TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
