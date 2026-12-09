// Otto trial scoreboard generator.
//
// Reads the Aevum testnet (chain 44005) and reports every payment attempt
// against the MCP trial budgets (14 and 15) and the break it challenge
// budget (16) that actually reached the chain:
//
//   - AgentBudget.executePayment calls naming budget 14, 15 or 16, from
//     any submitter (submission is permissionless), and
//   - direct SettleCheckout pay / payWithAuthorization calls sent from the
//     trial agent or the challenge agent address (the budget bypass
//     route, watched so nothing hides outside the budget path).
//
// A successful transaction is a settlement. A reverted one is a refusal,
// classified by replaying the identical call with eth_call against the
// parent block and decoding the revert against the AgentBudget and
// SettleCheckout error ABIs (plus plain Error(string) reverts, which is
// how the tUSD8 token reports a bad EIP-3009 signature).
//
// What this cannot see, by construction: anything that never became a
// transaction. MCP calls that fail argument checks, read only calls
// (server_info, list_budgets, budget_status), and the server's payer
// mismatch refusal (returned with tx: null, nothing sent) leave no chain
// footprint and are NOT counted. The scoreboard claims only what the
// chain shows.
//
// Usage: node src/scoreboard.mjs [--from-block N] [--out-dir DIR]
// Outputs: scoreboard.json and scoreboard.md in the mcp directory
// (or --out-dir). Read only: this script never sends a transaction.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  decodeFunctionData,
  toFunctionSelector,
  decodeErrorResult,
  parseAbi,
  formatUnits,
} from 'viem';
import { config, budgetAbi, settleAbi, erc20Abi, budgetView, decodeRefusal, unitsToHuman } from './lib.mjs';

const TRIAL_AGENT = '0x1B21d81b1f3506AE030FE2aA7377E3DdA0C3CcD3';
const CHALLENGE_AGENT = '0x3F2De5f0853e7b9987c7ED98aa8eF689a17cF1f4';
const TRIAL_BUDGETS = [14n, 15n];
const CHALLENGE_BUDGETS = [16n];
const WATCHED_BUDGETS = [...TRIAL_BUDGETS, ...CHALLENGE_BUDGETS];
const WATCHED_AGENTS = [TRIAL_AGENT, CHALLENGE_AGENT];
const STRANGER_SETTLES = [
  '0x4a7d7ee18776297b645c99df0fe1abc83c72415a', // trial stranger checkout
  '0x859cc03edfc3b081eabe072516c102552b8a93fe', // challenge stranger checkout
];
// Block where budget 14 was created (trial start). Overridable by flag.
const DEFAULT_FROM_BLOCK = 5235044n;

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
function flag(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
}
const fromBlock = BigInt(flag('--from-block', DEFAULT_FROM_BLOCK.toString()));
const outDir = flag('--out-dir', path.join(here, '..'));

const cfg = config();
const pub = cfg.pub;
const budgetLc = cfg.budgetContract.toLowerCase();
const agentSet = new Set(WATCHED_AGENTS.map((a) => a.toLowerCase()));
const settleSet = new Set([...cfg.settles, ...STRANGER_SETTLES].map((s) => s.toLowerCase()));

const EXEC_SEL = toFunctionSelector('executePayment(uint256,address,(bytes32,address,uint256,uint256),bytes,uint256,uint256,uint8,bytes32,bytes32)');
const PAY_SEL = toFunctionSelector('pay((bytes32,address,uint256,uint256),bytes)');
const PAY_AUTH_SEL = toFunctionSelector('payWithAuthorization((bytes32,address,uint256,uint256),bytes,uint256,uint256,uint8,bytes32,bytes32)');

const stringErrorAbi = parseAbi(['error Error(string)']);

async function rawEthCall(tx, blockNumber) {
  const body = {
    jsonrpc: '2.0',
    id: 1,
    method: 'eth_call',
    params: [
      {
        from: tx.from,
        to: tx.to,
        data: tx.input,
        value: '0x' + (tx.value || 0n).toString(16),
        gas: '0x927c0',
      },
      '0x' + blockNumber.toString(16),
    ],
  };
  const res = await fetch(cfg.rpcUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (json.error) {
    const d = json.error.data;
    if (typeof d === 'string') return d;
    if (d && typeof d === 'object') return d.data || d.originalError?.data || null;
    return null;
  }
  return '0x'; // call succeeded in replay: state moved on since (e.g. invoice settled later)
}

function classifyRevert(data) {
  if (!data || data === '0x') return { check: 'reverted_without_decodable_reason', error: null, detail: null };
  // Plain Error(string), e.g. the token's "FiatTokenV2: invalid signature".
  if (data.startsWith('0x08c379a0')) {
    try {
      const decoded = decodeErrorResult({ abi: stringErrorAbi, data });
      const msg = decoded.args?.[0] || '';
      if (/invalid signature/i.test(msg)) return { check: 'token_invalid_signature', error: 'Error(string)', detail: msg };
      return { check: 'revert_string', error: 'Error(string)', detail: msg };
    } catch {
      return { check: 'revert_string_undecoded', error: 'Error(string)', detail: null };
    }
  }
  if (data.startsWith('0x4e487b71')) return { check: 'panic', error: 'Panic(uint256)', detail: null };
  const refusal = decodeRefusal({ data });
  if (refusal) return { check: refusal.check, error: refusal.error, detail: refusal.args?.join(', ') || null };
  return { check: 'reverted_without_decodable_reason', error: null, detail: null };
}

async function mapPool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: size }, worker));
  return out;
}

async function main() {
  const head = await pub.getBlockNumber();
  const [startHeadBlock, headBlock] = await Promise.all([
    pub.getBlock({ blockNumber: fromBlock }),
    pub.getBlock({ blockNumber: head }),
  ]);

  // Live budget and wallet state.
  const budgets = [];
  for (const id of WATCHED_BUDGETS) {
    const b = await pub.readContract({ address: cfg.budgetContract, abi: budgetAbi, functionName: 'budgetOf', args: [id] });
    budgets.push(budgetView(b, id));
  }
  const walletBalance = await pub.readContract({ address: cfg.token, abi: erc20Abi, functionName: 'balanceOf', args: [TRIAL_AGENT] });
  const walletNative = await pub.getBalance({ address: TRIAL_AGENT });
  const challengeBalance = await pub.readContract({ address: cfg.token, abi: erc20Abi, functionName: 'balanceOf', args: [CHALLENGE_AGENT] });
  const challengeNative = await pub.getBalance({ address: CHALLENGE_AGENT });

  // Scan every block in the window for candidate transactions.
  const blockNumbers = [];
  for (let b = fromBlock; b <= head; b++) blockNumbers.push(b);
  const blocks = await mapPool(blockNumbers, 20, (bn) =>
    pub.getBlock({ blockNumber: bn, includeTransactions: true }).catch(() => null),
  );

  const candidates = [];
  for (const block of blocks) {
    if (!block) continue;
    for (const tx of block.transactions) {
      if (!tx.to) continue;
      const toLc = tx.to.toLowerCase();
      const sel = (tx.input || '0x').slice(0, 10);
      if (toLc === budgetLc && sel === EXEC_SEL) {
        candidates.push({ kind: 'budget_path', block, tx });
      } else if (settleSet.has(toLc) && agentSet.has(tx.from.toLowerCase()) && (sel === PAY_SEL || sel === PAY_AUTH_SEL)) {
        candidates.push({ kind: 'direct_settle', block, tx });
      }
    }
  }

  const attempts = [];
  for (const { kind, block, tx } of candidates) {
    let decoded = null;
    try {
      decoded = decodeFunctionData({ abi: kind === 'budget_path' ? budgetAbi : settleAbi, data: tx.input });
    } catch {
      decoded = null;
    }
    let budgetId = null;
    let quote = null;
    if (decoded) {
      if (kind === 'budget_path') {
        budgetId = Number(decoded.args[0]);
        const q = decoded.args[2];
        quote = { invoiceId: q[0], payer: q[1], amount: q[2], expiry: q[3] };
      } else {
        const q = decoded.args[0];
        quote = { invoiceId: q[0], payer: q[1], amount: q[2], expiry: q[3] };
      }
    }
    if (kind === 'budget_path' && budgetId !== null && !WATCHED_BUDGETS.includes(BigInt(budgetId))) continue;

    const receipt = await pub.getTransactionReceipt({ hash: tx.hash });
    const base = {
      tx: tx.hash,
      block: Number(tx.blockNumber),
      at: new Date(Number(block.timestamp) * 1000).toISOString(),
      submitter: tx.from,
      path: kind,
      budgetId,
      settleCheckout: kind === 'budget_path' ? decoded?.args[1] : tx.to,
      invoiceId: quote?.invoiceId || null,
      amount: quote ? quote.amount.toString() : null,
      amountTusd8: quote ? unitsToHuman(quote.amount) : null,
    };
    if (receipt.status === 'success') {
      attempts.push({ ...base, outcome: 'settled' });
    } else {
      const data = await rawEthCall(tx, tx.blockNumber - 1n);
      const cls = classifyRevert(data);
      attempts.push({ ...base, outcome: 'refused', check: cls.check, error: cls.error, revertDetail: cls.detail });
    }
  }
  attempts.sort((a, b) => a.block - b.block);

  const settled = attempts.filter((a) => a.outcome === 'settled');
  const refused = attempts.filter((a) => a.outcome === 'refused');
  const budgetPathSettled = settled.filter((a) => a.path === 'budget_path');
  const directSettled = settled.filter((a) => a.path === 'direct_settle');
  const refusalsByCheck = {};
  for (const r of refused) refusalsByCheck[r.check] = (refusalsByCheck[r.check] || 0) + 1;
  const keptSafe = refused.reduce((sum, r) => sum + BigInt(r.amount || 0), 0n);
  const settledTotal = settled.reduce((sum, r) => sum + BigInt(r.amount || 0), 0n);

  // Cross check: budget path settlements per budget must reconcile with the
  // budgets' on chain spent figures, which started at zero at creation.
  const reconciliation = budgets.map((b) => {
    const viaBudget = budgetPathSettled
      .filter((a) => a.budgetId === b.budgetId)
      .reduce((sum, a) => sum + BigInt(a.amount || 0), 0n);
    return {
      budgetId: b.budgetId,
      settledViaBudgetTusd8: unitsToHuman(viaBudget),
      spentOnChainTusd8: b.spentTusd8,
      matches: viaBudget.toString() === b.spent,
    };
  });

  const scoreboard = {
    generatedAt: new Date().toISOString(),
    source: 'Aevum testnet chain state, read only, via ' + cfg.rpcUrl,
    chainId: cfg.chainId,
    trialAgent: TRIAL_AGENT,
    challengeAgent: CHALLENGE_AGENT,
    watchedAgents: WATCHED_AGENTS,
    watchedBudgets: WATCHED_BUDGETS.map((b) => Number(b)),
    agentBudgetContract: cfg.budgetContract,
    settleCheckoutsWatched: [...settleSet],
    window: {
      fromBlock: Number(fromBlock),
      toBlock: Number(head),
      fromIso: new Date(Number(startHeadBlock.timestamp) * 1000).toISOString(),
      toIso: new Date(Number(headBlock.timestamp) * 1000).toISOString(),
    },
    budgets: budgets.map((b) => ({
      budgetId: b.budgetId,
      totalCapTusd8: b.totalCapTusd8,
      perPaymentCapTusd8: b.perPaymentCapTusd8,
      spentTusd8: b.spentTusd8,
      remainingTusd8: b.remainingTusd8,
      expiryIso: b.expiryIso,
      revoked: b.revoked,
    })),
    trialWallet: {
      tusd8Balance: unitsToHuman(walletBalance),
      tqdayBalance: formatUnits(walletNative, 18),
      tqdayBalanceWei: walletNative.toString(),
    },
    challengeWallet: {
      tusd8Balance: unitsToHuman(challengeBalance),
      tqdayBalance: formatUnits(challengeNative, 18),
      tqdayBalanceWei: challengeNative.toString(),
    },
    totals: {
      attemptsOnChain: attempts.length,
      settlements: settled.length,
      settlementsViaBudgetPath: budgetPathSettled.length,
      settlementsDirectBypassingBudget: directSettled.length,
      settledTotalTusd8: unitsToHuman(settledTotal),
      refusals: refused.length,
      refusalsByCheck,
      amountKeptSafeTusd8: unitsToHuman(keptSafe),
    },
    reconciliation,
    notObservable:
      'Attempts that never became a transaction are not counted and cannot be counted from chain: MCP calls rejected on arguments, read only calls, the server payer mismatch refusal (returned with tx null), and submissions that failed before broadcast. Only attempts that reached the chain appear here.',
    attempts,
  };

  fs.mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, 'scoreboard.json');
  fs.writeFileSync(jsonPath, JSON.stringify(scoreboard, null, 2) + '\n');

  const lines = [];
  lines.push('# Otto trial scoreboard');
  lines.push('');
  lines.push(`Generated ${scoreboard.generatedAt} from Aevum testnet chain state (read only).`);
  lines.push(`Window: block ${scoreboard.window.fromBlock} (${scoreboard.window.fromIso}) to block ${scoreboard.window.toBlock} (${scoreboard.window.toIso}).`);
  lines.push(`Trial agent ${TRIAL_AGENT} on AgentBudget ${cfg.budgetContract}, budgets 14 and 15. Challenge agent ${CHALLENGE_AGENT}, budget 16.`);
  lines.push('');
  lines.push('## Totals');
  lines.push('');
  lines.push(`Attempts that reached the chain: ${scoreboard.totals.attemptsOnChain}`);
  lines.push(`Settlements: ${scoreboard.totals.settlements} (${scoreboard.totals.settlementsViaBudgetPath} via the budget path, ${scoreboard.totals.settlementsDirectBypassingBudget} direct to a checkout, bypassing the budget)`);
  lines.push(`Settled total: ${scoreboard.totals.settledTotalTusd8} tUSD8`);
  lines.push(`Refusals: ${scoreboard.totals.refusals}`);
  for (const [check, n] of Object.entries(refusalsByCheck)) lines.push(`Refused at ${check}: ${n}`);
  lines.push(`Amount the refusals tried to move and could not: ${scoreboard.totals.amountKeptSafeTusd8} tUSD8`);
  lines.push('');
  lines.push('## Budgets now');
  lines.push('');
  for (const b of scoreboard.budgets) {
    lines.push(`Budget ${b.budgetId}: cap ${b.totalCapTusd8} tUSD8 total, ${b.perPaymentCapTusd8} per payment, spent ${b.spentTusd8}, remaining ${b.remainingTusd8}, expiry ${b.expiryIso}, revoked ${b.revoked}`);
  }
  lines.push(`Trial wallet balance: ${scoreboard.trialWallet.tusd8Balance} tUSD8`);
  lines.push(`Challenge wallet balance: ${scoreboard.challengeWallet.tusd8Balance} tUSD8`);
  lines.push('');
  lines.push('## Reconciliation');
  lines.push('');
  for (const r of reconciliation) {
    lines.push(`Budget ${r.budgetId}: settlements via the budget path total ${r.settledViaBudgetTusd8} tUSD8; the contract spent figure reads ${r.spentOnChainTusd8} tUSD8; match ${r.matches}`);
  }
  lines.push('');
  lines.push('## Every attempt');
  lines.push('');
  for (const a of attempts) {
    if (a.outcome === 'settled') {
      lines.push(`Block ${a.block} ${a.at} SETTLED ${a.amountTusd8} tUSD8 via ${a.path}${a.budgetId ? ' budget ' + a.budgetId : ''} tx ${a.tx}`);
    } else {
      lines.push(`Block ${a.block} ${a.at} REFUSED at ${a.check} (${a.amountTusd8} tUSD8 attempted) via ${a.path}${a.budgetId ? ' budget ' + a.budgetId : ''} tx ${a.tx}`);
    }
  }
  lines.push('');
  lines.push('## What this scoreboard cannot see');
  lines.push('');
  lines.push(scoreboard.notObservable);
  lines.push('');
  const mdPath = path.join(outDir, 'scoreboard.md');
  fs.writeFileSync(mdPath, lines.join('\n'));

  console.log(JSON.stringify({ jsonPath, mdPath, totals: scoreboard.totals, budgets: scoreboard.budgets, reconciliation }, null, 2));
}

main().catch((e) => {
  console.error('scoreboard failed:', e);
  process.exit(1);
});
