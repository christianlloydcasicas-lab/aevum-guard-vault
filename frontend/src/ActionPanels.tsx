import { useState } from 'react';
import { Contract, parseUnits } from 'ethers';
import { VAULT_ADDRESS, VAULT_ABI, styles } from './config';

interface Props {
  loading: boolean;
  coldBps: number;
  delaySec: number;
  myPolicy: { authorized: boolean; dailyLimit: string; spentInWindow: string } | null;
  pendingWd: { recipient: string; amount: string; unlockTime: number; exists: boolean } | null;
  onDeposit: (amt: string) => Promise<void>;
  onSendTx: (label: string, fn: (signer: any) => Promise<any>) => Promise<void>;
}

export function ActionPanels({ loading, coldBps, delaySec, myPolicy, pendingWd, onDeposit, onSendTx }: Props) {
  const [depositAmt, setDepositAmt] = useState('1.0');
  const [agentAddr, setAgentAddr] = useState('');
  const [agentCap, setAgentCap] = useState('0.25');
  const [spendTo, setSpendTo] = useState('');
  const [spendAmt, setSpendAmt] = useState('0.10');
  const [reserveTo, setReserveTo] = useState('');
  const [reserveAmt, setReserveAmt] = useState('0.50');

  return (
    <section style={styles.grid2}>
      <div style={styles.card}>
        <h3 style={styles.cardTitle}>1. Deposit & Auto-Route tUSD8</h3>
        <p style={styles.muted}>
          Automatically splits incoming tUSD8 into {coldBps / 100}% Cold Reserve and {(10000 - coldBps) / 100}% Hot Operational Pocket.
        </p>
        <div style={styles.row}>
          <input style={styles.input} type="number" step="0.1" value={depositAmt} onChange={(e) => setDepositAmt(e.target.value)} placeholder="Amount (tUSD8)" />
          <button disabled={loading} onClick={() => onDeposit(depositAmt)} style={styles.primaryBtn}>Approve & Deposit</button>
        </div>
      </div>

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>2. Execute Scoped Agent Spend (Hot Pocket)</h3>
        <p style={styles.muted}>
          {myPolicy?.authorized
            ? `Your Policy: ${myPolicy.spentInWindow} / ${myPolicy.dailyLimit} tUSD8 spent in 24h window`
            : 'Connect an authorized agent wallet to execute bounded payments.'}
        </p>
        <div style={styles.col}>
          <input style={styles.input} value={spendTo} onChange={(e) => setSpendTo(e.target.value)} placeholder="Recipient 0x..." />
          <div style={styles.row}>
            <input style={styles.input} type="number" step="0.05" value={spendAmt} onChange={(e) => setSpendAmt(e.target.value)} placeholder="Amount (tUSD8)" />
            <button disabled={loading} onClick={() => onSendTx('Execute Scoped Spend', (s) => new Contract(VAULT_ADDRESS, VAULT_ABI, s).executeScopedSpend(spendTo, parseUnits(spendAmt || '0', 6)))} style={styles.primaryBtn}>
              Send Payment
            </button>
          </div>
        </div>
      </div>

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>3. Owner: Configure Agent Spend Cap</h3>
        <p style={styles.muted}>Assign a rolling 24-hour tUSD8 cap or revoke an agent immediately.</p>
        <div style={styles.col}>
          <input style={styles.input} value={agentAddr} onChange={(e) => setAgentAddr(e.target.value)} placeholder="Agent Wallet 0x..." />
          <div style={styles.row}>
            <input style={styles.input} type="number" step="0.05" value={agentCap} onChange={(e) => setAgentCap(e.target.value)} placeholder="Daily Cap (tUSD8)" />
            <button disabled={loading} onClick={() => onSendTx('Set Agent Cap', (s) => new Contract(VAULT_ADDRESS, VAULT_ABI, s).configureSpender(agentAddr, parseUnits(agentCap || '0', 6)))} style={styles.primaryBtn}>
              Authorize
            </button>
            <button disabled={loading} onClick={() => onSendTx('Revoke Agent', (s) => new Contract(VAULT_ADDRESS, VAULT_ABI, s).revokeSpender(agentAddr))} style={styles.warnBtn}>
              Revoke
            </button>
          </div>
        </div>
      </div>

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>4. Cold Reserve Time-Lock Withdrawal</h3>
        <p style={styles.muted}>
          {pendingWd?.exists
            ? `Queued: ${pendingWd.amount} tUSD8 -> ${pendingWd.recipient.slice(0, 8)}...`
            : `Requires a mandatory ${delaySec}s cooling-off delay before execution.`}
        </p>
        <div style={styles.col}>
          <input style={styles.input} value={reserveTo} onChange={(e) => setReserveTo(e.target.value)} placeholder="Destination 0x..." />
          <div style={styles.row}>
            <input style={styles.input} type="number" step="0.1" value={reserveAmt} onChange={(e) => setReserveAmt(e.target.value)} placeholder="Amount (tUSD8)" />
            <button disabled={loading} onClick={() => onSendTx('Queue Reserve Withdrawal', (s) => new Contract(VAULT_ADDRESS, VAULT_ABI, s).requestReserveWithdrawal(reserveTo, parseUnits(reserveAmt || '0', 6)))} style={styles.primaryBtn}>
              Queue
            </button>
            {pendingWd?.exists && (
              <button disabled={loading} onClick={() => onSendTx('Execute Reserve Withdrawal', (s) => new Contract(VAULT_ADDRESS, VAULT_ABI, s).executeReserveWithdrawal())} style={styles.successBtn}>
                Execute
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
