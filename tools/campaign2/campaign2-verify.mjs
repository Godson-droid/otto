// Otto Campaign 2 verifier, adapted from the December 2026 Campaign 1 verifier.
// Independently re reads everything the campaign claimed, from chain state:
// every settlement is checked through settlementOf and isSettled on the
// contract it names, every refusal is checked to have reverted and to have
// settled nothing, every budget's spent total is checked against the ledger
// sum for that budget, and the whole tUSD8 float is reconciled across every
// role wallet and contract against the recorded starting total.
// Usage: node campaign-verify.mjs
import { createPublicClient, http, defineChain, parseAbi } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Published copy of the driver that ran the campaign. Paths resolve
// relative to this file inside the repo; set OTTO_DIR to override.
const OTTO = process.env.OTTO_DIR || fileURLToPath(new URL('../../', import.meta.url)).replace(/\/+$/, '');
const DIR = `${OTTO}/tools/campaign2`;
function loadEnv(path) {
  const out = {};
  for (const line of fs.readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}
const env = { ...loadEnv(`${OTTO}/.env`), ...loadEnv(`${OTTO}/.env.live`), ...loadEnv(`${OTTO}/.env.campaign`) };

const chain = defineChain({
  id: 44005,
  name: 'Aevum Testnet',
  nativeCurrency: { name: 'tQDAY', symbol: 'tQDAY', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc-test.qday.info'] } },
  contracts: { multicall3: { address: '0xcA11bde05977b3631167028862bE2a173976CA11' } },
});
const pub = createPublicClient({ chain, transport: http('https://rpc-test.qday.info', { retryCount: 6, retryDelay: 1200, timeout: 30000 }) });

const TUSD8 = '0x456569838f1d43009A91ebA4263147Afd7233483';
const settleAbi = parseAbi([
  'function settlementOf(bytes32) view returns ((address,uint256,uint64,bytes32))',
  'function isSettled(bytes32, uint256) view returns (bool)',
]);
const budgetAbi = [
  {
    type: 'function',
    name: 'budgetOf',
    stateMutability: 'view',
    inputs: [{ name: 'budgetId', type: 'uint256' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'owner', type: 'address' },
          { name: 'agent', type: 'address' },
          { name: 'totalCap', type: 'uint256' },
          { name: 'perPaymentCap', type: 'uint256' },
          { name: 'spent', type: 'uint256' },
          { name: 'expiry', type: 'uint256' },
          { name: 'revoked', type: 'bool' },
        ],
      },
    ],
  },
];
const erc20Abi = parseAbi(['function balanceOf(address) view returns (uint256)']);

const state = JSON.parse(fs.readFileSync(`${DIR}/state.json`, 'utf8'));
const summary = JSON.parse(fs.readFileSync(`${DIR}/summary.json`, 'utf8'));
const lines = fs.readFileSync(`${DIR}/ledger.jsonl`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const settles = lines.filter((l) => l.kind === 'settle');
const refuses = lines.filter((l) => l.kind === 'refuse');

const roleAddr = {
  deployer: privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY).address,
  merchant1: env.MERCHANT_ADDRESS,
  payer1: env.PAYER_ADDRESS,
  agent1: env.AGENT_ADDRESS,
  relayer: env.RELAYER_ADDRESS,
  merchant2: env.MERCHANT2_ADDRESS,
  agent2: env.AGENT2_ADDRESS,
  payer2: env.PAYER2_ADDRESS,
};

async function inChunks(items, size, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await fn(items.slice(i, i + size))));
  }
  return out;
}

// 1. Settlements: settlementOf must show the ledger payer and amount, and
//    isSettled at the exact amount must be true.
const settleChecks = await inChunks(settles, 100, async (chunk) => {
  const calls = [];
  for (const s of chunk) {
    calls.push({ address: s.settle, abi: settleAbi, functionName: 'settlementOf', args: [s.invoice] });
    calls.push({ address: s.settle, abi: settleAbi, functionName: 'isSettled', args: [s.invoice, BigInt(s.amount)] });
  }
  const res = await pub.multicall({ contracts: calls, allowFailure: false });
  return chunk.map((s, i) => {
    const st = res[i * 2];
    const flag = res[i * 2 + 1];
    const ok = st[0].toLowerCase() === roleAddr[s.payer].toLowerCase() && st[1] === BigInt(s.amount) && flag === true;
    return { tx: s.tx, ok };
  });
});
const settlesVerified = settleChecks.filter((c) => c.ok).length;

// 2. Refusals: the receipt must show a revert, and settlementOf must be empty.
const refuseChecks = await inChunks(refuses, 10, async (chunk) => {
  const receipts = [];
  for (const r of chunk) receipts.push(await pub.getTransactionReceipt({ hash: r.tx }));
  const calls = chunk.map((r) => ({ address: r.settle, abi: settleAbi, functionName: 'settlementOf', args: [r.invoice] }));
  const res = await pub.multicall({ contracts: calls, allowFailure: false });
  return chunk.map((r, i) => {
    const st = res[i];
    let ok;
    if (r.class === 'double-settlement') {
      // The replay was refused because the invoice was already settled: the
      // original settlement record must still stand, unchanged.
      const orig = settles.find((x) => x.invoice === r.invoice);
      ok =
        receipts[i].status === 'reverted' &&
        orig !== undefined &&
        st[0].toLowerCase() === roleAddr[orig.payer].toLowerCase() &&
        st[1] === BigInt(orig.amount);
    } else {
      ok = receipts[i].status === 'reverted' && st[0] === '0x0000000000000000000000000000000000000000' && st[1] === 0n;
    }
    return { tx: r.tx, class: r.class, ok };
  });
});
const refusesVerified = refuseChecks.filter((c) => c.ok).length;

// 3. Budgets: spent on chain equals the ledger sum per budget.
const budgetReport = {};
for (const [name, id] of Object.entries(state.budgetIds)) {
  const b = await pub.readContract({ address: summary.contracts.budgets, abi: budgetAbi, functionName: 'budgetOf', args: [BigInt(id)] });
  const ledgerSum = settles.filter((s) => s.budget === id).reduce((a, s) => a + BigInt(s.amount), 0n);
  budgetReport[name] = {
    id,
    totalCap: b.totalCap.toString(),
    perPaymentCap: b.perPaymentCap.toString(),
    spentOnChain: b.spent.toString(),
    spentInLedger: ledgerSum.toString(),
    remaining: (b.totalCap - b.spent).toString(),
    revoked: b.revoked,
    match: b.spent === ledgerSum,
  };
}

// 4. Float reconciliation: every role wallet plus the three fresh contracts.
const endBalances = {};
let endTotal = 0n;
for (const [role, addr] of Object.entries(roleAddr)) {
  const bal = await pub.readContract({ address: TUSD8, abi: erc20Abi, functionName: 'balanceOf', args: [addr] });
  endBalances[role] = bal.toString();
  endTotal += bal;
}
for (const c of [summary.contracts.settle1, summary.contracts.settle2, summary.contracts.budgets]) {
  endTotal += await pub.readContract({ address: TUSD8, abi: erc20Abi, functionName: 'balanceOf', args: [c] });
}

const report = {
  settlementsInLedger: settles.length,
  settlementsVerifiedOnChain: settlesVerified,
  refusalsInLedger: refuses.length,
  refusalsVerifiedOnChain: refusesVerified,
  budgets: budgetReport,
  startTotal: state.startTotal,
  endTotal: endTotal.toString(),
  floatReconciles: endTotal.toString() === state.startTotal,
  endBalances,
  failedSettlements: settleChecks.filter((c) => !c.ok).map((c) => c.tx),
  failedRefusals: refuseChecks.filter((c) => !c.ok).map((c) => ({ tx: c.tx, class: c.class })),
};
fs.writeFileSync(`${DIR}/verification.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
