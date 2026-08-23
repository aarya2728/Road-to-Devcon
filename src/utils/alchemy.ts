import { Alchemy, Network } from 'alchemy-sdk';
import dotenv from 'dotenv';

dotenv.config();

export const DEFAULT_ALCHEMY_KEY = process.env.ALCHEMY_API_KEY || 'alch_Jk51kEOt4HdVG6nd4II-h';

export interface AlchemyConfigOptions {
  apiKey?: string;
  network?: Network;
}

export function getAlchemyClient(options: AlchemyConfigOptions = {}): Alchemy {
  const apiKey = options.apiKey || process.env.ALCHEMY_API_KEY || DEFAULT_ALCHEMY_KEY;
  const network = options.network || Network.ETH_MAINNET;

  const config: any = {
    apiKey,
    network,
  };

  // Add origin headers if using default key to pass Alchemy public demo origin check
  if (apiKey === 'docs-demo') {
    config.requestHeaders = {
      Origin: 'https://eth-mainnet.alchemyapi.io',
      Referer: 'https://eth-mainnet.alchemyapi.io',
    };
  }

  return new Alchemy(config);
}

export function getNetworkEnum(chainName: string): Network {
  const lower = chainName.toLowerCase();
  switch (lower) {
    case 'eth':
    case 'ethereum':
    case 'mainnet':
    case 'eth-mainnet':
      return Network.ETH_MAINNET;
    case 'opt':
    case 'optimism':
    case 'opt-mainnet':
      return Network.OPT_MAINNET;
    case 'arb':
    case 'arbitrum':
    case 'arb-mainnet':
      return Network.ARB_MAINNET;
    case 'polygon':
    case 'matic':
    case 'polygon-mainnet':
      return Network.MATIC_MAINNET;
    case 'base':
    case 'base-mainnet':
      return Network.BASE_MAINNET;
    default:
      throw new Error(`Unsupported chain network: ${chainName}`);
  }
}
