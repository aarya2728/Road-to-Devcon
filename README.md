# 🌐 Road to Devcon I — Onchain Tools Toolkit

A production-grade, highly resilient Node.js / TypeScript CLI toolkit designed to tackle the three **Road to Devcon I** onchain developer challenges:

1. **The Wallet That Won't Explain Itself** (`explain-wallet`): Exhaustive, 5-category, bidirectional, fully paginated transfer ledger query engine.
2. **The Multi-Chain Bag Nobody Can Total Up** (`multichain-portfolio`): Multi-chain token balance & pricing aggregator with strict partial-failure warnings.
3. **The Alert That Fired Twice (Or Never)** (`watch-events`): Production event log watcher with state persistence, automatic block range slicing, and reorg safety.

---

## 📋 Table of Contents

- [Overview & Architecture](#-overview--architecture)
- [Challenge 1: The Wallet That Won't Explain Itself](#-challenge-1-the-wallet-that-wont-explain-itself)
- [Challenge 2: The Multi-Chain Bag Nobody Can Total Up](#-challenge-2-the-multi-chain-bag-nobody-can-total-up)
- [Challenge 3: The Alert That Fired Twice (Or Never)](#-challenge-3-the-alert-that-fired-twice-or-never)
- [Installation & Quick Start](#-installation--quick-start)
- [CLI Reference](#-cli-reference)
- [Project Directory Structure](#-project-directory-structure)
- [Integration Testing](#-integration-testing)
- [License](#-license)

---

## 🏗️ Overview & Architecture

Modern Web3 apps and indexers often suffer from silent data omissions, truncated API responses, and naive single-chain RPC polling. This repository provides three specialized CLI tools built on top of **Alchemy SDK**, **Ethers.js v6**, **Commander**, and **TypeScript** to solve these issues deterministically.

```
                  ┌──────────────────────────────────────────────┐
                  │       Unified CLI: road-to-devcon           │
                  └──────┬──────────────┬──────────────┬─────────┘
                         │              │              │
        ┌────────────────┴┐    ┌────────┴─────────┐   ┌┴────────────────┐
        │ explain-wallet  │    │multichain-portf. │   │  watch-events   │
        └────────┬────────┘    └────────┬─────────┘   └────────┬────────┘
                 │                      │                      │
        ┌────────┴────────┐    ┌────────┴─────────┐   ┌────────┴────────┐
        │ Transfers API   │    │ Multi-Chain RPCs │   │ eth_getLogs RPC │
        │ (5 Categories)  │    │ & Pricing Engine │   │ & State Storage │
        └─────────────────┘    └──────────────────┘   └─────────────────┘
```

---

## 🔍 Challenge 1: The Wallet That Won't Explain Itself

### Problem Statement
Most block explorers truncate wallet activity or default to showing only standard external ETH transactions, omitting internal contract executions and NFT transfers. When analyzing active addresses (e.g., `vitalik.eth`), naive tools miss thousands of transactions.

### Key Technical Pillars
1. **Explicit 5-Category Coverage**: Explicitly requests all transfer categories in every call:
   - `external`: Native ETH wallet-to-wallet transfers.
   - `internal`: Internal ETH contract executions (DEX payouts, vault sweeps).
   - `erc20`: Fungible token movements (USDC, UNI, WETH, etc.).
   - `erc721`: Non-fungible token mints and transfers.
   - `erc1155`: Multi-token standard transfers.
2. **Bidirectional Streams**: Executes two distinct query passes:
   - Outgoing Transfers (`fromAddress === targetAddress`)
   - Incoming Transfers (`toAddress === targetAddress`)
3. **Exhaustive `do...while` Pagination Draining**: Loops through `pageKey` cursors until `pageKey` is `null`/`undefined`, ensuring busy wallets with 20,000+ transactions are fully drained.
4. **Self-Transfer Deduplication**: Deduplicates transfers where `from === to === targetAddress` using Alchemy's `uniqueId` to prevent double-counting.
5. **Human-Readable Feed**: Formats transactions into a clean CLI table displaying Date/Time, Direction (`IN`, `OUT`, `SELF`), Category, Asset, Value, Counterparty, and Transaction Hash.

---

## 💰 Challenge 2: The Multi-Chain Bag Nobody Can Total Up

### Problem Statement
Users hold assets scattered across Ethereum, Optimism, Arbitrum, Polygon, and Base. Most wallet UIs show one chain at a time, or quietly under-report total values when an RPC hiccups because the API returns an HTTP 200 with partial error objects.

### Key Technical Pillars
1. **Multi-Chain Fan-out Query**: Concurrently queries token balances and native balances across Ethereum, Optimism, Arbitrum, Polygon, and Base using `Promise.allSettled`.
2. **Token Pricing Engine**: Fetches current prices to compute per-token, per-chain, and total portfolio USD valuations.
3. **Strict Partial Failure Detection**: Inspects network errors and `error.partialErrors` from Alchemy endpoints. When any chain RPC fails or is disabled:
   - Displays a prominent `⚠️ WARNING: INCOMPLETE PORTFOLIO DATA (PARTIAL FAILURE DETECTED)` banner.
   - Lists the exact failing chain RPCs and error messages.
   - Prevents an incomplete total from being deceptively presented as a complete figure.

---

## 🔔 Challenge 3: The Alert That Fired Twice (Or Never)

### Problem Statement
Naively polling event logs with `eth_getLogs` leads to missed alerts after RPC blips or duplicate alerts after chain reorgs or restarts.

### Key Technical Pillars
1. **Tracked Block Range Advancement**: Dynamically calculates poll ranges `[lastProcessedBlock + 1, currentHead]` using real chain head data (`eth_blockNumber` / `eth_getBlockByNumber`).
2. **State Persistence**: Saves `lastProcessedBlock`, `seenLogKeys` (`${txHash}-${logIndex}`), and block hash history in `checkpoint.json` across process restarts.
3. **Automatic Range Slicing**: If `eth_getLogs` throws a "range too large" or log limit error, the watcher recursively bisects the block range into smaller chunks.
4. **Reorg Detection & Rollback**: Compares saved block hashes at `lastProcessedBlock` against live node data. If a reorg is detected, rolls back checkpoint N blocks to a safe common ancestor.

---

## ⚡ Installation & Quick Start

### Prerequisites
- **Node.js**: v20.12+ (v22 LTS recommended)
- **npm** or **npx**

### Step-by-Step Setup

1. **Clone & Install Dependencies**:
   ```bash
   git clone <repository-url>
   cd road-to-devcon-tools
   npm install
   ```

2. **Configure Environment Variables**:
   Create a `.env` file in the root directory:
   ```env
   ALCHEMY_API_KEY=alch_Jk51kEOt4HdVG6nd4II-h
   ```

3. **Build the Project**:
   ```bash
   npm run build
   ```

4. **Optional: Generate Standalone Executable (`.exe`)**:
   You can bundle the CLI into a standalone single-file binary using `pkg`:
   ```bash
   npx @yao-pkg/pkg dist/index.js -t node20-win-x64 -o road-to-devcon-tools.exe
   ```

---

## 🚀 CLI Reference

### 1. Wallet Explainer (`explain-wallet`)
Queries full paginated historical activity for an address or ENS name.

```bash
# Using tsx directly
npx tsx src/bin/explain-wallet.ts 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045

# Or via package script
npm run explain-wallet vitalik.eth

# Options:
#   -k, --api-key <key>       Alchemy API Key
#   -n, --network <network>   Network name (default: eth-mainnet)
#   -m, --max-pages <number>  Max pages to fetch (default: unlimited/full drain)
#   -s, --sort <order>        Sort order: asc or desc (default: desc)
#   --json                    Output raw JSON summary
```

### 2. Multi-Chain Portfolio (`multichain-portfolio`)
Fetches holdings across chains, computes USD value, and surfaces partial failure warnings.

```bash
# Using tsx directly
npx tsx src/bin/multichain-portfolio.ts 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045

# Or via package script
npm run multichain-portfolio vitalik.eth

# Custom chain selection:
npx tsx src/bin/multichain-portfolio.ts vitalik.eth -c eth-mainnet opt-mainnet arb-mainnet
```

### 3. Event Watcher (`watch-events`)
Polls smart contract event logs with state checkpointing and reorg safety.

```bash
# Watch USDC Transfer events on Mainnet (Single pass)
npx tsx src/bin/watch-events.ts 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 --once

# Continuous watching mode (Polls every 5 seconds)
npx tsx src/bin/watch-events.ts 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 -i 5000

# Options:
#   -e, --event-sig <sig>     Event signature (default: Transfer(address,address,uint256))
#   -f, --from-block <block>  Starting block number
#   -c, --checkpoint <path>   Checkpoint storage file (default: ./checkpoint.json)
#   --once                    Run a single polling pass and exit
```

### 4. Master CLI (`road-to-devcon`)
Access all tools through a single entry point:

```bash
npx tsx src/index.ts explain vitalik.eth
npx tsx src/index.ts portfolio vitalik.eth
npx tsx src/index.ts watch 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 --once
```

---

## 📂 Project Directory Structure

```
.
├── .env                       # Environment configuration (Alchemy API key)
├── package.json               # Package manifests and CLI bin scripts
├── tsconfig.json              # TypeScript compiler configuration
├── README.md                  # Detailed documentation
├── bin/                       # Executable Node.js entry scripts
│   ├── explain-wallet.js
│   ├── multichain-portfolio.js
│   ├── watch-events.js
│   └── road-to-devcon.js
├── src/
│   ├── index.ts               # Master CLI entry point
│   ├── wallet-explainer/      # Challenge 1: Transfer Explainer
│   │   ├── explainer.ts       # Pagination, 5-category, bidirectional logic
│   │   ├── formatter.ts       # CLI table and feed formatting
│   │   └── types.ts           # Interfaces & types
│   ├── multichain-portfolio/  # Challenge 2: Portfolio Aggregator
│   │   ├── portfolio.ts       # Fan-out queries & partial error handling
│   │   ├── formatter.ts       # Portfolio breakdown & warning banner renderer
│   │   └── types.ts           # Interfaces & types
│   ├── event-watcher/         # Challenge 3: Event Watcher Service
│   │   ├── watcher.ts         # eth_getLogs polling, range slicing, reorg engine
│   │   ├── storage.ts         # Checkpoint storage persistence
│   │   └── types.ts           # Interfaces & types
│   └── utils/
│       └── alchemy.ts         # Alchemy SDK client initializer & network resolver
└── test/
    └── run-tests.ts           # Integration & unit test suite
```

---

## 🧪 Integration Testing

The test suite validates category coverage, deduplication, formatting, partial failure warnings, and storage persistence.

```bash
npm test
```

### Expected Output:
```text
====================================================
  RUNNING ROAD TO DEVCON I SUITE INTEGRATION TESTS
====================================================

✓ [PASS] Wallet Explainer: Explicit Category Coverage (5 categories)
✓ [PASS] Wallet Explainer: Formatter Output Title
✓ [PASS] Wallet Explainer: Pagination Indicator
✓ [PASS] Wallet Explainer: Self-Transfer Handling
✓ [PASS] Multi-Chain Portfolio: Partial Failure Detection
✓ [PASS] Multi-Chain Portfolio: Failed Chain Recording
✓ [PASS] Multi-Chain Portfolio: Explicit Warning Banner Rendered
✓ [PASS] Event Watcher: Checkpoint Block Saved/Loaded
✓ [PASS] Event Watcher: Seen Log Keys Persistence

====================================================
  TEST RESULTS: 9 PASSED, 0 FAILED
====================================================
```

---

## 📄 License

MIT License. Developed for the **Road to Devcon I** Hackathon / Compete Challenges.
