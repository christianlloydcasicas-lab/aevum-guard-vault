# 🛡️ AevumGuardVault

**Non-custodial `tUSD8` treasury vault on QDay Aevum with automated cold/hot routing, scoped daily agent spend caps, time-locks, and an instant Guardian kill switch.**

Built for **Aevum Builder Challenge #1: Ship on QDay** (Dec 2026).

---

## 🎯 Problem & Real-World Utility
As AI agents, automated trading bots, and programmatic payment pipelines begin managing real stablecoin liquidity on QDay, traditional single-key wallets expose entire treasuries to runaway execution bugs or private-key compromises.

**AevumGuardVault** enforces hard, on-chain financial guardrails at the smart contract layer:
1. **Automated Cold/Hot Treasury Routing:** Every incoming `tUSD8` deposit automatically partitions into an **80% Cold Reserve** (long-term capital protection) and a **20% Hot Operational Pocket** (active liquidity).
2. **Scoped Daily Agent Spend Caps:** Authorized AI agents or sub-wallets can execute payments from the Hot Pocket strictly within a rolling 24-hour `tUSD8` cap—never touching the Cold Reserve.
3. **Time-Locked Reserve Withdrawals:** Moving funds out of the Cold Reserve requires queueing a withdrawal and waiting through a mandatory cooling-off delay.
4. **Dual-Key Guardian Circuit Breaker:** Either the Owner or an independent Guardian co-signer can trigger `emergencyFreeze()` with zero delay—halting all outbound spends, cancelling queued reserve withdrawals, and requiring Guardian approval to unfreeze.

---

## 🏗️ System Architecture

```text
                       +-----------------------------------+

                       |        Depositor / Treasury       |
                       +-----------------+-----------------+
                                         |
                             depositAndRoute(amount)
                                         |
                                         v
+---------------------------------------------------------------------------------+

|                      AevumGuardVault (0x0F7AcFD2...54dAa)                       |
|                                                                                 |
|   +-----------------------------------+   +---------------------------------+   |
|   |       COLD RESERVE (80%)          |   |    HOT OPERATIONAL POCKET (20%) |   |
|   |  • Protected Principal            |   |  • Active Agent Liquidity       |   |
|   |  • Time-Locked Withdrawals Only   |   |  • Rolling 24h Daily Spend Caps |   |
|   +-----------------+-----------------+   +----------------+----------------+   |
|                     |                                      |                    |
|     requestReserveWithdrawal()             executeScopedSpend(to, amount)       |
|                     v                                      v                    |
|   +-----------------------------------+   +---------------------------------+   |
|   |   Mandatory Cooling-Off Delay     |   |   Authorized AI Agent / Bot     |   |
|   |   (Cancelled on Emergency Freeze) |   |   (Zero-Delay Revocation)       |   |
|   +-----------------------------------+   +---------------------------------+   |
|                                                                                 |
|   [!] GUARDIAN CIRCUIT BREAKER: emergencyFreeze() -> Instant Global Halt        |
+---------------------------------------------------------------------------------+
```

---

## 🌐 Deployed Contracts & On-Chain Proof (Aevum Testnet)

* **Network:** QDay Aevum Testnet (Chain ID: `44005`)
* **RPC Endpoint:** `https://rpc-test.qday.info`
* **Explorer:** `https://explorer-test.qday.info`

| Component | Address / Identifier | Status |
| :--- | :--- | :--- |
| **`AevumGuardVault`** | `0x0F7AcFD2B1a923818B504fDb786CBef8a6054dAa` | Deployed & Verified |
| **`tUSD8` Stablecoin** | `0x456569838f1d43009A91ebA4263147Afd7233483` | 6 Decimals |
| **Owner (Deployer)** | `0xd86763A1dcC87ee4B7Beeac2E6b019e1a44E6EE0` | Active |
| **Guardian Co-Signer** | `0xF6dff8dACB6882C645a3eB6B87290B7bA5226e00` | Active |

### Verifiable End-to-End Transaction Hashes
1. **Contract Deployment (`80%` Cold / `20%` Hot, `120s` Cooling-Off Window):**  
   `0x63dab181bc667bbbd1d94de964d913a652c0a8294fcc37599080402f8b680c6c`
2. **Approve `2.0 tUSD8` (`2,000,000` units):**  
   `0xbfe5b682645370be175ebdf6835fff3e73d7b2bb8bb96d7d557a4b265f49aba2`
3. **Deposit & Auto-Route `2.0 tUSD8` (`1.6 tUSD8` Cold / `0.4 tUSD8` Hot):**  
   `0x006e14f5697cc05726f6877e08e3f12bf59c61174048754597c35bd04632640b`
4. **Configure Scoped Agent Policy (`0.25 tUSD8` Daily Spend Cap):**  
   `0xd35b94f6b59fa165e483d83e5efcf07feee8d3c4175abbc45af351a64761ebaf`

---

## 🚀 Local Setup & Testing (Foundry)

### Prerequisites
* [Foundry](https://getfoundry.sh) (`forge`, `cast`)

### 1. Clone & Build
```bash
git clone https://github.com/christianlloydcasicas-lab/aevum-guard-vault.git
cd aevum-guard-vault
forge install
forge build
```

### 2. Run Unit Tests
All 8 security and policy tests (auto-splits, daily spend caps, 24h resets, spender revocation, time-locks, and Guardian freeze overrides) run locally:
```bash
forge test -vv
```

### 3. Interact via `cast` on Aevum Testnet
```bash
# Check Cold Reserve and Hot Operational Pocket balances
cast call 0x0F7AcFD2B1a923818B504fDb786CBef8a6054dAa "coldReserveBalance()(uint256)" --rpc-url https://rpc-test.qday.info
cast call 0x0F7AcFD2B1a923818B504fDb786CBef8a6054dAa "hotOperationalBalance()(uint256)" --rpc-url https://rpc-test.qday.info
```

---

## 🛡️ Security & Safety Controls
* **Reentrancy Protection:** Inherits OpenZeppelin `ReentrancyGuard` with `nonReentrant` applied as the outermost modifier on all token transfer entry points.
* **SafeERC20 Transfers:** Uses `SafeERC20` for all `tUSD8` interactions.
* **Asymmetric Emergency Circuit Breaker:** `emergencyFreeze()` executes with zero delay by either Owner or Guardian and automatically deletes any pending Cold Reserve withdrawal, while `unfreezeVault()` strictly requires Guardian approval.
