import { AssetTransfersCategory, AssetTransfersResult, Alchemy, Network } from 'alchemy-sdk';
import { getAlchemyClient, getNetworkEnum } from '../utils/alchemy.js';
import { FormattedTransfer, WalletExplainerOptions, TransferFetchSummary } from './types.js';

export const EXPLICIT_CATEGORIES: AssetTransfersCategory[] = [
  AssetTransfersCategory.EXTERNAL,
  AssetTransfersCategory.INTERNAL,
  AssetTransfersCategory.ERC20,
  AssetTransfersCategory.ERC721,
  AssetTransfersCategory.ERC1155,
];

export async function fetchCompleteWalletHistory(
  addressInput: string,
  options: WalletExplainerOptions = {}
): Promise<TransferFetchSummary> {
  const network = options.network ? getNetworkEnum(options.network) : Network.ETH_MAINNET;
  const alchemy = getAlchemyClient({ apiKey: options.apiKey, network });

  // Resolve ENS or validate address
  let targetAddress = addressInput.trim();
  if (targetAddress.endsWith('.eth') || !targetAddress.startsWith('0x')) {
    const resolved = await alchemy.core.resolveName(targetAddress);
    if (!resolved) {
      throw new Error(`Could not resolve ENS name: ${targetAddress}`);
    }
    targetAddress = resolved;
  }

  targetAddress = targetAddress.toLowerCase();

  const rawTransfersSent: AssetTransfersResult[] = [];
  const rawTransfersReceived: AssetTransfersResult[] = [];

  let pagesSentFetched = 0;
  let pagesReceivedFetched = 0;

  // 1. Query OUTGOING transfers (fromAddress: targetAddress) with exhaustive pagination
  let pageKeySent: string | undefined = undefined;
  do {
    const params: any = {
      fromAddress: targetAddress,
      category: EXPLICIT_CATEGORIES,
      withMetadata: true,
      excludeZeroValue: false,
      maxCount: 1000,
    };
    if (pageKeySent) {
      params.pageKey = pageKeySent;
    }

    const response = await alchemy.core.getAssetTransfers(params);
    pagesSentFetched++;
    if (response.transfers && response.transfers.length > 0) {
      rawTransfersSent.push(...response.transfers);
    }
    pageKeySent = response.pageKey;

    if (options.maxPages && pagesSentFetched >= options.maxPages) {
      break;
    }
  } while (pageKeySent);

  // 2. Query INCOMING transfers (toAddress: targetAddress) with exhaustive pagination
  let pageKeyReceived: string | undefined = undefined;
  do {
    const params: any = {
      toAddress: targetAddress,
      category: EXPLICIT_CATEGORIES,
      withMetadata: true,
      excludeZeroValue: false,
      maxCount: 1000,
    };
    if (pageKeyReceived) {
      params.pageKey = pageKeyReceived;
    }

    const response = await alchemy.core.getAssetTransfers(params);
    pagesReceivedFetched++;
    if (response.transfers && response.transfers.length > 0) {
      rawTransfersReceived.push(...response.transfers);
    }
    pageKeyReceived = response.pageKey;

    if (options.maxPages && pagesReceivedFetched >= options.maxPages) {
      break;
    }
  } while (pageKeyReceived);

  // 3. Process, merge, and deduplicate transfers
  const seenUniqueIds = new Set<string>();
  const formattedTransfers: FormattedTransfer[] = [];

  let inCount = 0;
  let outCount = 0;
  let selfCount = 0;

  const processTransfer = (t: AssetTransfersResult) => {
    // Unique ID generation (use Alchemy uniqueId or fallback hash-category-index)
    const uniqueId = t.uniqueId || `${t.hash}-${t.category}-${t.from}-${t.to}-${t.tokenId || t.value || ''}`;
    if (seenUniqueIds.has(uniqueId)) {
      return;
    }
    seenUniqueIds.add(uniqueId);

    const fromAddr = (t.from || '').toLowerCase();
    const toAddr = (t.to || '').toLowerCase();

    let direction: 'IN' | 'OUT' | 'SELF';
    if (fromAddr === targetAddress && toAddr === targetAddress) {
      direction = 'SELF';
      selfCount++;
    } else if (fromAddr === targetAddress) {
      direction = 'OUT';
      outCount++;
    } else {
      direction = 'IN';
      inCount++;
    }

    const counterparty = direction === 'OUT' ? t.to || 'Unknown' : t.from || 'Unknown';

    formattedTransfers.push({
      uniqueId,
      hash: t.hash || '',
      blockNum: t.blockNum || '0',
      timestamp: (t as any).metadata?.blockTimestamp || (t as any).blockTimestamp || '',
      category: t.category,
      direction,
      from: t.from || '',
      to: t.to || '',
      counterparty,
      value: t.value !== undefined && t.value !== null ? t.value : null,
      asset: t.asset || null,
      tokenId: t.tokenId || null,
      rawContractAddress: t.rawContract?.address || null,
    });
  };

  rawTransfersSent.forEach(processTransfer);
  rawTransfersReceived.forEach(processTransfer);

  // 4. Sort transfers chronologically
  const sortOrder = options.sortOrder || 'desc'; // Default newest first for CLI feed
  formattedTransfers.sort((a, b) => {
    const timeA = a.timestamp ? new Date(a.timestamp).getTime() : parseInt(a.blockNum, 16) || 0;
    const timeB = b.timestamp ? new Date(b.timestamp).getTime() : parseInt(b.blockNum, 16) || 0;
    return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
  });

  return {
    address: addressInput,
    resolvedAddress: targetAddress,
    totalTransfers: formattedTransfers.length,
    inCount,
    outCount,
    selfCount,
    pagesSentFetched,
    pagesReceivedFetched,
    categoriesQueried: EXPLICIT_CATEGORIES.map(c => String(c)),
    transfers: formattedTransfers,
  };
}
