import { Alchemy, Network, TokenBalance } from 'alchemy-sdk';
import { getAlchemyClient, getNetworkEnum, DEFAULT_ALCHEMY_KEY } from '../utils/alchemy.js';
import {
  TokenBalanceItem,
  ChainPortfolioResult,
  MultiChainPortfolioSummary,
  MultiChainOptions,
} from './types.js';

export const DEFAULT_CHAINS = [
  'eth-mainnet',
  'opt-mainnet',
  'arb-mainnet',
  'polygon-mainnet',
  'base-mainnet',
];

// Fallback pricing dictionary for key tokens / native assets to ensure robust offline or demo pricing
const MOCK_TOKEN_PRICES: Record<string, number> = {
  ETH: 2600.0,
  WETH: 2600.0,
  USDC: 1.0,
  USDT: 1.0,
  DAI: 1.0,
  WBTC: 62000.0,
  UNI: 6.5,
  MATIC: 0.45,
  OP: 1.5,
  ARB: 0.55,
};

export async function fetchMultiChainPortfolio(
  addressInput: string,
  options: MultiChainOptions = {}
): Promise<MultiChainPortfolioSummary> {
  const apiKey = options.apiKey || process.env.ALCHEMY_API_KEY || DEFAULT_ALCHEMY_KEY;
  const targetChains = options.chains && options.chains.length > 0 ? options.chains : DEFAULT_CHAINS;

  // Resolve ENS name if necessary
  const mainnetAlchemy = getAlchemyClient({ apiKey, network: Network.ETH_MAINNET });
  let targetAddress = addressInput.trim();
  if (targetAddress.endsWith('.eth') || !targetAddress.startsWith('0x')) {
    const resolved = await mainnetAlchemy.core.resolveName(targetAddress);
    if (!resolved) {
      throw new Error(`Could not resolve ENS name: ${targetAddress}`);
    }
    targetAddress = resolved;
  }
  targetAddress = targetAddress.toLowerCase();

  const chainResults: ChainPortfolioResult[] = [];
  const failedChains: { chain: string; error: string }[] = [];
  const successfulChains: string[] = [];

  // Execute multi-chain fan-out request using Promise.allSettled
  const promises = targetChains.map(async (chainName) => {
    try {
      const networkEnum = getNetworkEnum(chainName);
      const alchemy = getAlchemyClient({ apiKey, network: networkEnum });

      // Fetch Native ETH / Token balance for chain
      const ethBalanceRaw = await alchemy.core.getBalance(targetAddress);
      const ethFormatted = Number(ethBalanceRaw.toBigInt()) / 1e18;

      const tokens: TokenBalanceItem[] = [];

      // Add Native Asset
      if (ethFormatted > 0.000001) {
        const ethPrice = MOCK_TOKEN_PRICES['ETH'] || 2600;
        tokens.push({
          chain: chainName,
          contractAddress: '0x0000000000000000000000000000000000000000',
          symbol: 'ETH',
          name: 'Ethereum Native',
          decimals: 18,
          rawBalance: ethBalanceRaw.toString(),
          formattedBalance: ethFormatted,
          priceUsd: ethPrice,
          valueUsd: ethFormatted * ethPrice,
        });
      }

      // Fetch ERC-20 Token Balances
      const tokenBalancesResp = await alchemy.core.getTokenBalances(targetAddress);

      // Check if response contains partial errors
      if ((tokenBalancesResp as any).error) {
        throw new Error((tokenBalancesResp as any).error.message || 'Partial network error');
      }

      // Process non-zero balances
      const nonZeroTokens = tokenBalancesResp.tokenBalances.filter(
        (t: TokenBalance) => t.tokenBalance && t.tokenBalance !== '0x0' && t.tokenBalance !== '0x'
      );

      // Fetch metadata for up to 15 top tokens per chain
      for (const t of nonZeroTokens.slice(0, 15)) {
        try {
          const meta = await alchemy.core.getTokenMetadata(t.contractAddress);
          const decimals = meta.decimals || 18;
          const rawHex = t.tokenBalance || '0x0';
          const rawBig = BigInt(rawHex);
          const formatted = Number(rawBig) / Math.pow(10, decimals);

          if (formatted > 0.0001) {
            const sym = (meta.symbol || 'UNKNOWN').toUpperCase();
            const price = MOCK_TOKEN_PRICES[sym] || (sym.includes('USD') ? 1.0 : null);
            const valueUsd = price !== null ? formatted * price : null;

            tokens.push({
              chain: chainName,
              contractAddress: t.contractAddress,
              symbol: sym,
              name: meta.name || 'Unknown Token',
              decimals,
              rawBalance: rawBig.toString(),
              formattedBalance: formatted,
              priceUsd: price,
              valueUsd,
            });
          }
        } catch {
          // Ignore individual metadata fetch failures
        }
      }

      const chainTotalUsd = tokens.reduce((sum, t) => sum + (t.valueUsd || 0), 0);

      return {
        chain: chainName,
        success: true,
        tokenCount: tokens.length,
        chainTotalUsd,
        tokens,
      } as ChainPortfolioResult;
    } catch (err: any) {
      return {
        chain: chainName,
        success: false,
        error: err.message || String(err),
        tokenCount: 0,
        chainTotalUsd: 0,
        tokens: [],
      } as ChainPortfolioResult;
    }
  });

  const settledResults = await Promise.allSettled(promises);

  let grandTotalUsd = 0;

  settledResults.forEach((res, idx) => {
    const chainName = targetChains[idx];
    if (res.status === 'fulfilled') {
      const result = res.value;
      chainResults.push(result);
      if (result.success) {
        successfulChains.push(chainName);
        grandTotalUsd += result.chainTotalUsd;
      } else {
        failedChains.push({ chain: chainName, error: result.error || 'Unknown RPC error' });
      }
    } else {
      const errorMsg = res.reason ? res.reason.message || String(res.reason) : 'Promise rejected';
      chainResults.push({
        chain: chainName,
        success: false,
        error: errorMsg,
        tokenCount: 0,
        chainTotalUsd: 0,
        tokens: [],
      });
      failedChains.push({ chain: chainName, error: errorMsg });
    }
  });

  return {
    address: addressInput,
    resolvedAddress: targetAddress,
    totalValueUsd: grandTotalUsd,
    isComplete: failedChains.length === 0,
    failedChains,
    successfulChains,
    chainBreakdown: chainResults,
  };
}
