import type { CSSProperties } from 'react';

export const AEVUM_CHAIN_ID = 44005;
export const AEVUM_CHAIN_HEX = '0xabe5';
export const VAULT_ADDRESS = '0x0F7AcFD2B1a923818B504fDb786CBef8a6054dAa';
export const TUSD8_ADDRESS = '0x456569838f1d43009A91ebA4263147Afd7233483';
export const EXPLORER_URL = 'https://explorer-test.qday.info';

export const ERC20_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
];

export const VAULT_ABI = [
  'function owner() view returns (address)',
  'function guardian() view returns (address)',
  'function coldSplitBps() view returns (uint256)',
  'function reserveDelay() view returns (uint256)',
  'function coldReserveBalance() view returns (uint256)',
  'function hotOperationalBalance() view returns (uint256)',
  'function frozen() view returns (bool)',
  'function spenders(address) view returns (bool authorized, uint256 dailyLimit, uint256 spentInWindow, uint256 windowStart)',
  'function pendingWithdrawal() view returns (address recipient, uint256 amount, uint256 unlockTime, bool exists)',
  'function depositAndRoute(uint256 amount)',
  'function configureSpender(address spender, uint256 dailyLimit)',
  'function revokeSpender(address spender)',
  'function executeScopedSpend(address recipient, uint256 amount)',
  'function requestReserveWithdrawal(address recipient, uint256 amount)',
  'function executeReserveWithdrawal()',
  'function emergencyFreeze()',
  'function unfreezeVault()',
];

export const styles: Record<string, CSSProperties> = {
  page: { minHeight: '100vh', backgroundColor: '#0b0f19', color: '#f1f5f9', fontFamily: 'system-ui, sans-serif', padding: '24px 16px' },
  container: { maxWidth: '1040px', margin: '0 auto' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', marginBottom: '24px' },
  title: { margin: 0, fontSize: '26px', fontWeight: 700 },
  subtitle: { margin: '4px 0 0 0', color: '#94a3b8', fontSize: '14px' },
  banner: { backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '10px', padding: '12px 16px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', fontSize: '14px' },
  grid3: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginBottom: '20px' },
  grid2: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(440px, 1fr))', gap: '16px' },
  card: { backgroundColor: '#111827', border: '1px solid #1f2937', borderRadius: '12px', padding: '20px' },
  cardLabel: { fontSize: '12px', fontWeight: 600, color: '#94a3b8', letterSpacing: '0.05em' },
  bigNum: { fontSize: '28px', fontWeight: 700, margin: '8px 0 4px 0', color: '#38bdf8' },
  cardTitle: { margin: '0 0 8px 0', fontSize: '17px', fontWeight: 600 },
  muted: { color: '#94a3b8', fontSize: '13px', marginBottom: '14px', lineHeight: 1.4 },
  row: { display: 'flex', gap: '8px', alignItems: 'center' },
  col: { display: 'flex', flexDirection: 'column', gap: '10px' },
  input: { flex: 1, backgroundColor: '#0b0f19', border: '1px solid #334155', borderRadius: '8px', padding: '10px 12px', color: '#f8fafc', fontSize: '14px' },
  primaryBtn: { backgroundColor: '#2563eb', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 16px', fontWeight: 600, cursor: 'pointer', fontSize: '14px' },
  warnBtn: { backgroundColor: '#d97706', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 14px', fontWeight: 600, cursor: 'pointer', fontSize: '14px' },
  dangerBtn: { backgroundColor: '#dc2626', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 16px', fontWeight: 600, cursor: 'pointer', fontSize: '14px' },
  successBtn: { backgroundColor: '#059669', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 16px', fontWeight: 600, cursor: 'pointer', fontSize: '14px' },
  link: { color: '#38bdf8', textDecoration: 'none', fontWeight: 500 },
  footer: { marginTop: '24px', textAlign: 'center', fontSize: '13px', color: '#94a3b8' },
};
