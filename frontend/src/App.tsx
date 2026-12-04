import { useState, useEffect, useCallback } from 'react';
import { BrowserProvider, JsonRpcProvider, Contract, formatUnits, parseUnits } from 'ethers';
import { AEVUM_CHAIN_ID, VAULT_ADDRESS, TUSD8_ADDRESS, EXPLORER_URL, ERC20_ABI, VAULT_ABI, styles } from './config';
import { ActionPanels } from './ActionPanels';

declare global {
  interface Window { ethereum?: any; }
}

const RPC_URL = 'https://qday.info';

export default function App() {
  const [account, setAccount] = useState('');
  const [chainId, setChainId] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [lastTx, setLastTx] = useState('');
  const [ownerAddr, setOwnerAddr] = useState('');
  const [guardianAddr, setGuardianAddr] = useState('');
  const [coldBal, setColdBal] = useState('0');
  const [hotBal, setHotBal] = useState('0');
  const [walletTusd, setWalletTusd] = useState('0');
  const [isFrozen, setIsFrozen] = useState(false);
  const [coldBps, setColdBps] = useState(8000);
  const [delaySec, setDelaySec] = useState(120);
  const [myPolicy, setMyPolicy] = useState<{ authorized: boolean; dailyLimit: string; spentInWindow: string } | null>(null);
  const [pendingWd, setPendingWd] = useState<{ recipient: string; amount: string; unlockTime: number; exists: boolean } | null>(null);

  const refreshState = useCallback(async (userAddr?: string) => {
    try {
      let currentChain = 0;
      if (window.ethereum) {
        const hexId = await window.ethereum.request({ method: 'eth_chainId' });
        currentChain = parseInt(hexId, 16);
        setChainId(currentChain);
      }
      const provider = window.ethereum && currentChain === AEVUM_CHAIN_ID
        ? new BrowserProvider(window.ethereum)
        : new JsonRpcProvider(RPC_URL);

      const vault = new Contract(VAULT_ADDRESS, VAULT_ABI, provider);
      const tusd = new Contract(TUSD8_ADDRESS, ERC20_ABI, provider);
      const [own, guard, cold, hot, frozenFlag, bps, delay, pending] = await Promise.all([
        vault.owner().catch(() => ''), vault.guardian().catch(() => ''),
        vault.coldReserveBalance().catch(() => 0n), vault.hotOperationalBalance().catch(() => 0n),
        vault.frozen().catch(() => false), vault.coldSplitBps().catch(() => 8000n),
        vault.reserveDelay().catch(() => 120n),
        vault.pendingWithdrawal().catch(() => ({ recipient: '', amount: 0n, unlockTime: 0n, exists: false })),
      ]);

      if (own) setOwnerAddr(own);
      if (guard) setGuardianAddr(guard);
      setColdBal(formatUnits(cold, 6)); setHotBal(formatUnits(hot, 6));
      setIsFrozen(Boolean(frozenFlag)); setColdBps(Number(bps)); setDelaySec(Number(delay));
      setPendingWd({ recipient: pending.recipient || '', amount: formatUnits(pending.amount || 0n, 6), unlockTime: Number(pending.unlockTime || 0n), exists: Boolean(pending.exists) });

      const active = userAddr || account;
      if (active) {
        const [uBal, policy] = await Promise.all([
          tusd.balanceOf(active).catch(() => 0n),
          vault.spenders(active).catch(() => ({ authorized: false, dailyLimit: 0n, spentInWindow: 0n })),
        ]);
        setWalletTusd(formatUnits(uBal, 6));
        setMyPolicy({ authorized: Boolean(policy.authorized), dailyLimit: formatUnits(policy.dailyLimit || 0n, 6), spentInWindow: formatUnits(policy.spentInWindow || 0n, 6) });
      }
    } catch (e) { console.error(e); }
  }, [account]);
  useEffect(() => {
    refreshState();
    if (!window.ethereum?.on) return;
    const onChain = (hex: string) => { setChainId(parseInt(hex, 16)); refreshState(); };
    const onAcc = (accs: string[]) => { if (accs && accs.length > 0) { setAccount(accs[0]); refreshState(accs[0]); } };
    window.ethereum.on('chainChanged', onChain);
    window.ethereum.on('accountsChanged', onAcc);
    return () => {
      window.ethereum.removeListener('chainChanged', onChain);
      window.ethereum.removeListener('accountsChanged', onAcc);
    };
  }, [refreshState]);

  const connectWallet = async () => {
    if (!window.ethereum) { setStatusMsg('Please install MetaMask or Coinbase Wallet.'); return; }
    try {
      const accounts: string[] = await window.ethereum.request({ method: 'eth_requestAccounts' });
      const hexId: string = await window.ethereum.request({ method: 'eth_chainId' });
      const currentChain = parseInt(hexId, 16);
      setAccount(accounts[0]);
      setChainId(currentChain);
      await refreshState(accounts[0]);
      setStatusMsg(currentChain === AEVUM_CHAIN_ID
        ? 'Connected to QDay Aevum Testnet (44005).'
        : `Wallet connected (Chain ${currentChain}). Select QDay Aevum (44005) in your wallet network menu.`);
    } catch (e: any) {
      setStatusMsg(`Wallet prompt closed: ${e?.message || 'Unlock wallet and click Connect.'}`);
    }
  };

  const sendTx = async (label: string, fn: (signer: any) => Promise<any>) => {
    if (!account) { setStatusMsg('Connect your wallet first.'); return; }
    if (chainId !== AEVUM_CHAIN_ID) {
      setStatusMsg(`Wrong network (${chainId}). Switch to QDay Aevum (44005) inside your wallet first.`);
      return;
    }
    setLoading(true);
    setStatusMsg(`${label}: Waiting for signature...`);
    try {
      const provider = new BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const tx = await fn(signer);
      setLastTx(tx.hash);
      setStatusMsg(`${label}: Confirming on Aevum Testnet...`);
      await new JsonRpcProvider(RPC_URL).waitForTransaction(tx.hash);
      setStatusMsg(`${label}: Confirmed on-chain!`);
      await refreshState(account);
    } catch (e: any) {
      setStatusMsg(`Error: ${e?.reason || e?.shortMessage || e?.message || 'Transaction reverted'}`);
    } finally { setLoading(false); }
  };

  const handleDeposit = async (amt: string) => {
    const units = parseUnits(amt || '0', 6);
    await sendTx('Approve & Deposit tUSD8', async (signer) => {
      const tusd = new Contract(TUSD8_ADDRESS, ERC20_ABI, signer);
      if ((await tusd.allowance(account, VAULT_ADDRESS)) < units) {
        await (await tusd.approve(VAULT_ADDRESS, units)).wait();
      }
      return new Contract(VAULT_ADDRESS, VAULT_ABI, signer).depositAndRoute(units);
    });
  };
  const isOwner = account && ownerAddr && account.toLowerCase() === ownerAddr.toLowerCase();
  const isGuardian = account && guardianAddr && account.toLowerCase() === guardianAddr.toLowerCase();

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <h1 style={styles.title}>🛡️ AevumGuardVault</h1>
            <p style={styles.subtitle}>Policy-Enforced tUSD8 Treasury & AI Agent Spend Guard on QDay Aevum (Chain ID 44005)</p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {account && chainId !== AEVUM_CHAIN_ID && <span style={styles.warnBtn}>Switch Wallet to 44005 (Now: {chainId})</span>}
            <button onClick={() => account ? (setAccount(''), setStatusMsg('Wallet disconnected.')) : connectWallet()} title={account ? 'Click to disconnect' : 'Connect Wallet'} style={styles.primaryBtn}>{account ? `${account.slice(0, 6)}...${account.slice(-4)} (Disconnect)` : 'Connect Wallet'}</button>
          </div>
        </header>

        {(statusMsg || lastTx) && (
          <div style={styles.banner}>
            <div>{statusMsg}</div>
            {lastTx && <a href={`${EXPLORER_URL}/tx/${lastTx}`} target="_blank" rel="noreferrer" style={styles.link}>View Tx on Explorer: {lastTx.slice(0, 12)}... ↗</a>}
          </div>
        )}

        <section style={styles.grid3}>
          <div style={styles.card}>
            <div style={styles.cardLabel}>COLD RESERVE ({coldBps / 100}%)</div>
            <div style={styles.bigNum}>{coldBal} tUSD8</div>
            <div style={styles.muted}>Time-locked ({delaySec}s cooling-off delay)</div>
          </div>
          <div style={styles.card}>
            <div style={styles.cardLabel}>HOT OPERATIONAL POCKET ({(10000 - coldBps) / 100}%)</div>
            <div style={styles.bigNum}>{hotBal} tUSD8</div>
            <div style={styles.muted}>Scoped daily liquidity for AI agents</div>
          </div>
          <div style={styles.card}>
            <div style={styles.cardLabel}>VAULT CIRCUIT BREAKER</div>
            <div style={{ ...styles.bigNum, color: isFrozen ? '#ef4444' : '#10b981' }}>{isFrozen ? 'FROZEN (HALTED)' : 'ACTIVE & GUARDED'}</div>
            <div style={styles.muted}>Wallet tUSD8: <strong>{walletTusd}</strong> | Role: <strong>{isOwner ? 'Owner' : isGuardian ? 'Guardian' : 'Viewer'}</strong></div>
          </div>
        </section>

        <ActionPanels loading={loading} coldBps={coldBps} delaySec={delaySec} myPolicy={myPolicy} pendingWd={pendingWd} onDeposit={handleDeposit} onSendTx={sendTx} />

        <section style={{ ...styles.card, borderColor: '#ef4444', marginTop: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ ...styles.cardTitle, color: '#f87171', margin: 0 }}>🚨 Guardian Emergency Circuit Breaker</h3>
              <p style={{ ...styles.muted, margin: '4px 0 0 0' }}>Owner or Guardian can freeze all outbound transfers instantly. Only Guardian can unfreeze.</p>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button disabled={loading || isFrozen} onClick={() => sendTx('Emergency Freeze', (s) => new Contract(VAULT_ADDRESS, VAULT_ABI, s).emergencyFreeze())} style={styles.dangerBtn}>Trigger Emergency Freeze</button>
              <button disabled={loading || !isFrozen} onClick={() => sendTx('Guardian Unfreeze', (s) => new Contract(VAULT_ADDRESS, VAULT_ABI, s).unfreezeVault())} style={styles.successBtn}>Guardian Unfreeze</button>
            </div>
          </div>
        </section>

        <footer style={styles.footer}>
          <span>Verified Vault: </span>
          <a href={`${EXPLORER_URL}/address/${VAULT_ADDRESS}`} target="_blank" rel="noreferrer" style={styles.link}>{VAULT_ADDRESS} ↗</a>
        </footer>
      </div>
    </div>
  );
}
