# 🛡️ AevumGuardVault

**Policy-Enforced `tUSD8` Treasury & AI Agent Spend Guard on QDay Aevum**

🎬 **Demo Video:** [Watch Walkthrough]https://youtu.be/l2WVILT8VoA  
🌐 **Live Web App:** [https://aevum-guard-vault.vercel.app](https://aevum-guard-vault.vercel.app)  
🏆 **Built for:** Aevum Builder Challenge #1: Ship on QDay (Dec 2026)

---

## 🎯 Overview & Architecture

AevumGuardVault protects crypto treasuries and autonomous AI agents from runaway execution or key compromises via deterministic smart contract guardrails:

* **Automated 80/20 Partitioning:** Incoming `tUSD8` splits automatically into an **80% Cold Reserve** (time-locked principal) and **20% Hot Operational Pocket** (active agent liquidity).
* **Scoped Daily Agent Caps:** Authorized AI agents spend from the Hot Pocket within rolling 24-hour limits (`executeScopedSpend`).
* **Time-Locked Cold Withdrawals:** Reserve withdrawals require a mandatory cooling-off delay (`requestReserveWithdrawal` -> `executeReserveWithdrawal`).
* **Dual-Key Circuit Breaker:** Either Owner or Guardian can trigger an instant global halt (`emergencyFreeze`) that cancels pending withdrawals; only the independent Guardian can unfreeze.

### Deployed Contracts (QDay Aevum Testnet — Chain ID `44005`)
* **AevumGuardVault:** [`0x0F7AcFD2B1a923818B504fDb786CBef8a6054dAa`](https://qday.info)
* **tUSD8 Stablecoin:** [`0x456569838f1d43009A91ebA4263147Afd7233483`](https://qday.info)
* **RPC / Explorer:** `https://rpc-test.qday.info` | `https://explorer-test.qday.info`

---

## 🚀 Local Setup

### Smart Contracts (Foundry)
```bash
git clone https://github.com
cd aevum-guard-vault
forge install && forge build && forge test -vv
```

### Frontend Dashboard (React + Vite + ethers v6)
```bash
cd frontend && npm install && npm run dev
```
*(Note: Brand-new `.vercel.app` subdomains may trigger Coinbase Wallet's default new-domain alert; click **Continue to site** using a dedicated testnet-only wallet on Chain ID `44005`, or run locally at `http://localhost:5173`.)*
