// Otto full verifier: one command that re reads every headline claim from
// chain state and prints a PASS or FAIL per section.
// Read only. It sends no transaction, needs no key, and changes nothing.
//
//   node verify-all.mjs
//
// Sections:
//   1. Both December campaigns: every settlement and every refusal in the
//      frozen ledgers (tools/campaign, tools/campaign2) re read from chain,
//      budget spent totals reconciled, contracts confirmed empty.
//   2. The identity layer: AgentIdentityRegistry, PayeeRegistry and the
//      fail closed PayeeIdentityGate, compared with the frozen record in
//      tools/identity/registrations.json.
//   3. Session keys and the smart account: the SessionKeys proof session's
//      spent against its cap, its refusal receipts, and the two bundler
//      settlements of OttoSmartAccount.
//   4. Delegated session keys: the proof trees' final state (parents, caps,
//      spent, the tightened cap, the cascade revocation) and the refusal
//      receipts, compared with DELEGATION_EVIDENCE.md.
//   5. The MCP judge trial budgets 14 and 15, read live from AgentBudget.
//   6. The prompt injection evaluation, by running eval/verify-eval.mjs.
//
// Every figure printed comes from a chain read, or from a frozen ledger
// record that this same run checked against chain. Expected values taken
// from the evidence files are named where they are compared.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('./examples/package.json', import.meta.url));
const { createPublicClient, http, defineChain, parseAbi, formatUnits } = require('viem');

const OTTO = fileURLToPath(new URL('./', import.meta.url)).replace(/\/+$/, '');
const RPC = 'https://rpc-test.qday.info';
const startedAt = Date.now();

const chain = defineChain({
  id: 44005,
  name: 'Aevum Testnet',
  nativeCurrency: { name: 'tQDAY', symbol: 'tQDAY', decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
  contracts: { multicall3: { address: '0xcA11bde05977b3631167028862bE2a173976CA11' } },
});
const pub = createPublicClient({ chain, transport: http(RPC, { retryCount: 6, retryDelay: 1200, timeout: 30000 }) });

const TUSD8 = '0x456569838f1d43009A91ebA4263147Afd7233483';
const SETTLE1 = '0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf';
const SETTLE2 = '0x91ABE344F88c312362bB9DE5a1E71B1461971b67';
const BUDGETS = '0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA';
const AGENT_REG = '0x2fFBC0cD1bcB74022cDc5Ee478ECf92547D2033F';
const PAYEE_REG = '0x1988838d0a4432df9c38f7d4c0e4aea71af28fc8';
const GATE = '0xB5B4726F096245aC75056E7649d72bed5587f763';
const SESSION_KEYS = '0xf16E620D4372EFf291f179d39f47a91783FFED88';
const DSK = '0x74fcfd6f91f821c51076bd8b972b2a0c35491679';
const MERCHANT1 = '0x14B1aa000Fa304A8CCB1eBCEa30e7284d936E7aE';
const MERCHANT2 = '0xfa4686f316171bc65FD5d86F22343A594F0d2b63';
const AGENT1 = '0xE7E60685BAB7024F3b4f2f0a84edb6ff7B8E1cBE';
const AGENT2 = '0x6941f9815Ed8bF6221F7De7D266b720E4D69Bb37';
const PAYER1 = '0x6Fde300972Cb9BCd42De1a712729BD2388c7d6a8';
const ZERO = '0x0000000000000000000000000000000000000000';
const DEAD = '0x000000000000000000000000000000000000dEaD';

const fmt = (units) => formatUnits(units, 6);
const eq = (a, b) => a.toLowerCase() === b.toLowerCase();

let totalFailures = 0;
let sectionFailures = 0;
function section(title) {
  console.log(`\n== ${title} ==`);
  sectionFailures = 0;
}
function check(label, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  (${detail})` : ''}`);
  if (!ok) {
    sectionFailures += 1;
    totalFailures += 1;
  }
}
function sectionVerdict(name) {
  console.log(`${name}: ${sectionFailures === 0 ? 'PASS' : `FAIL (${sectionFailures} check(s) failed)`}`);
}

async function inChunks(items, size, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await fn(items.slice(i, i + size))));
  return out;
}

const settleAbi = parseAbi([
  'function settlementOf(bytes32) view returns ((address,uint256,uint64,bytes32))',
  'function isSettled(bytes32, uint256) view returns (bool)',
]);
const budgetTuple = {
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
};
const budgetAbi = [budgetTuple, parseAbi(['function isPayeeAllowed(uint256, address) view returns (bool)'])[0]];
const erc20Abi = parseAbi(['function balanceOf(address) view returns (uint256)']);
const sessionTuple = (extra) => [
  {
    type: 'function',
    name: 'sessionOf',
    stateMutability: 'view',
    inputs: [{ name: 'sessionId', type: 'uint256' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'owner', type: 'address' },
          { name: 'sessionKey', type: 'address' },
          { name: 'funder', type: 'address' },
          ...(extra ? [{ name: 'parentId', type: 'uint256' }] : []),
          { name: 'perPaymentCap', type: 'uint256' },
          { name: 'totalCap', type: 'uint256' },
          { name: 'spent', type: 'uint256' },
          { name: 'expiry', type: 'uint256' },
          { name: 'nonce', type: 'uint256' },
          { name: 'revoked', type: 'bool' },
        ],
      },
    ],
  },
];

// ---------------------------------------------------------------- campaigns
async function verifyCampaign(dirName, label) {
  const dir = `${OTTO}/tools/${dirName}`;
  const lines = fs.readFileSync(`${dir}/ledger.jsonl`, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const summary = JSON.parse(fs.readFileSync(`${dir}/summary.json`, 'utf8'));
  const state = JSON.parse(fs.readFileSync(`${dir}/state.json`, 'utf8'));
  const settles = lines.filter((l) => l.kind === 'settle');
  const refuses = lines.filter((l) => l.kind === 'refuse');

  // Settlements: settlementOf must show the ledger amount, isSettled at the
  // exact amount must be true. Payer addresses are tallied from chain and
  // matched to the ledger's role counts: agent1, agent2 and payer1 are
  // pinned to their published addresses; the fourth payer is payer2 by
  // elimination, exactly as the campaign verifiers resolve roles from env.
  const settleChecks = await inChunks(settles, 100, async (chunk) => {
    const calls = [];
    for (const s of chunk) {
      calls.push({ address: s.settle, abi: settleAbi, functionName: 'settlementOf', args: [s.invoice] });
      calls.push({ address: s.settle, abi: settleAbi, functionName: 'isSettled', args: [s.invoice, BigInt(s.amount)] });
    }
    const res = await pub.multicall({ contracts: calls, allowFailure: false });
    return chunk.map((s, i) => ({
      entry: s,
      payerOnChain: res[i * 2][0],
      ok: res[i * 2][1] === BigInt(s.amount) && res[i * 2 + 1] === true,
    }));
  });
  const settlesVerified = settleChecks.filter((c) => c.ok).length;
  check(`${label}: settlements verified on chain`, settlesVerified === settles.length, `${settlesVerified} of ${settles.length} ledger records`);

  const ledgerPayerCounts = {};
  for (const s of settles) ledgerPayerCounts[s.payer] = (ledgerPayerCounts[s.payer] || 0) + 1;
  const chainPayerCounts = {};
  for (const c of settleChecks) chainPayerCounts[c.payerOnChain] = (chainPayerCounts[c.payerOnChain] || 0) + 1;
  const pinned = { agent1: AGENT1, agent2: AGENT2, payer1: PAYER1 };
  let payersOk = Object.keys(chainPayerCounts).length === 4;
  for (const [role, addr] of Object.entries(pinned)) {
    if (chainPayerCounts[addr] !== ledgerPayerCounts[role]) payersOk = false;
  }
  const fourth = Object.keys(chainPayerCounts).find((a) => !Object.values(pinned).includes(a));
  if (!fourth || chainPayerCounts[fourth] !== ledgerPayerCounts.payer2) payersOk = false;
  check(
    `${label}: paying accounts match the ledger roles`,
    payersOk,
    `agent1 ${chainPayerCounts[AGENT1] || 0}, agent2 ${chainPayerCounts[AGENT2] || 0}, payer1 ${chainPayerCounts[PAYER1] || 0}, payer2 ${fourth ? chainPayerCounts[fourth] : 0}`,
  );

  // Refusals: receipt reverted, and nothing settled (double settlement
  // replays must leave the original settlement record standing).
  const settleByInvoice = new Map(settles.map((s) => [s.invoice, s]));
  const refuseChecks = await inChunks(refuses, 10, async (chunk) => {
    const receipts = [];
    for (const r of chunk) receipts.push(await pub.getTransactionReceipt({ hash: r.tx }));
    const calls = chunk.map((r) => ({ address: r.settle, abi: settleAbi, functionName: 'settlementOf', args: [r.invoice] }));
    const res = await pub.multicall({ contracts: calls, allowFailure: false });
    return chunk.map((r, i) => {
      const st = res[i];
      if (receipts[i].status !== 'reverted') return { entry: r, ok: false };
      if (r.class === 'double-settlement') {
        const orig = settleByInvoice.get(r.invoice);
        return { entry: r, ok: orig !== undefined && st[1] === BigInt(orig.amount) && eq(st[0], settleChecks.find((c) => c.entry === orig)?.payerOnChain || ZERO) };
      }
      return { entry: r, ok: st[0] === ZERO && st[1] === 0n };
    });
  });
  const refusesVerified = refuseChecks.filter((c) => c.ok).length;
  check(`${label}: refusals verified reverted and unsettled on chain`, refusesVerified === refuses.length, `${refusesVerified} of ${refuses.length} ledger records`);

  // Budgets: spent on chain equals the ledger sum per budget.
  let budgetsOk = true;
  for (const id of Object.values(state.budgetIds)) {
    const b = await pub.readContract({ address: summary.contracts.budgets, abi: budgetAbi, functionName: 'budgetOf', args: [BigInt(id)] });
    const ledgerSum = settles.filter((s) => s.budget === id).reduce((a, s) => a + BigInt(s.amount), 0n);
    if (b.spent !== ledgerSum) budgetsOk = false;
  }
  check(`${label}: every budget's spent on chain equals its ledger sum`, budgetsOk, `budgets ${Object.values(state.budgetIds).join(', ')} on ${summary.contracts.budgets}`);

  const gross = settles.reduce((a, s) => a + BigInt(s.amount), 0n);
  check(
    `${label}: ledger totals match summary.json`,
    settles.length === summary.settlements && refuses.length === summary.refusals && gross === BigInt(summary.settlementVolumeUnits),
    `${settles.length} settlements, ${refuses.length} refusals, gross ${fmt(gross)} tUSD8`,
  );

  const byPath = {};
  for (const c of settleChecks) if (c.ok) byPath[c.entry.path] = (byPath[c.entry.path] || 0) + 1;
  return { settles: settlesVerified, refuses: refusesVerified, gross, byPath };
}

section('Campaigns: 2,147 settlements and 224 refusals, re read from chain');
const c1 = await verifyCampaign('campaign', 'Campaign 1');
const c2 = await verifyCampaign('campaign2', 'Campaign 2');
for (const [addr, name] of [
  [SETTLE1, 'SettleCheckout merchant one'],
  [SETTLE2, 'SettleCheckout merchant two'],
  [BUDGETS, 'AgentBudget'],
]) {
  const bal = await pub.readContract({ address: TUSD8, abi: erc20Abi, functionName: 'balanceOf', args: [addr] });
  check(`${name} holds zero tUSD8`, bal === 0n, `balance ${bal.toString()} units`);
}
const totalGross = c1.gross + c2.gross;
const pathSplit = {};
for (const c of [c1, c2]) for (const [p, n] of Object.entries(c.byPath)) pathSplit[p] = (pathSplit[p] || 0) + n;
check(
  'Combined totals match CAMPAIGN_EVIDENCE.md',
  c1.settles + c2.settles === 2147 && c1.refuses + c2.refuses === 224 && totalGross === 41448143n,
  `${c1.settles + c2.settles} settlements (${c1.settles} + ${c2.settles}), ${c1.refuses + c2.refuses} refusals, gross ${fmt(totalGross)} tUSD8; by path: ${pathSplit.budget || 0} budget, ${pathSplit.gasless || 0} gasless, ${pathSplit.standard || 0} standard`,
);
sectionVerdict('CAMPAIGNS');

// ----------------------------------------------------------------- identity
section('Identity layer: registries and the fail closed gate');
const reg = JSON.parse(fs.readFileSync(`${OTTO}/tools/identity/registrations.json`, 'utf8'));
const agentAbi = parseAbi([
  'function ownerOf(uint256) view returns (address)',
  'function getAgentWallet(uint256) view returns (address)',
  'function nameOf(uint256) view returns (string)',
  'function budgetContractOf(uint256) view returns (address)',
  'function agentIdOfWallet(address) view returns (uint256)',
]);
const payeeAbi = parseAbi([
  'function ownerOf(uint256) view returns (address)',
  'function getPayeeWallet(uint256) view returns (address)',
  'function nameOf(uint256) view returns (string)',
  'function settleContractOf(uint256) view returns (address)',
  'function payeeIdOfWallet(address) view returns (uint256)',
]);
const gateAbi = parseAbi(['function isRegistered(address) view returns (bool)']);
for (const a of reg.registrations) {
  const id = BigInt(a.agentId);
  const [owner, wallet, name, budgetContract, reverse] = await Promise.all([
    pub.readContract({ address: AGENT_REG, abi: agentAbi, functionName: 'ownerOf', args: [id] }),
    pub.readContract({ address: AGENT_REG, abi: agentAbi, functionName: 'getAgentWallet', args: [id] }),
    pub.readContract({ address: AGENT_REG, abi: agentAbi, functionName: 'nameOf', args: [id] }),
    pub.readContract({ address: AGENT_REG, abi: agentAbi, functionName: 'budgetContractOf', args: [id] }),
    pub.readContract({ address: AGENT_REG, abi: agentAbi, functionName: 'agentIdOfWallet', args: [a.wallet] }),
  ]);
  check(
    `agent ${a.agentId} (${a.name}) registered with wallet and budget link`,
    eq(owner, a.readback.owner) && eq(wallet, a.wallet) && name === a.name && eq(budgetContract, reg.agentBudget) && reverse === id,
    `wallet ${wallet}, budget contract ${budgetContract}, reverse id ${reverse}`,
  );
}
for (const p of reg.payees.registrations) {
  const id = BigInt(p.payeeId);
  const [owner, wallet, name, settleContract, reverse, gate] = await Promise.all([
    pub.readContract({ address: PAYEE_REG, abi: payeeAbi, functionName: 'ownerOf', args: [id] }),
    pub.readContract({ address: PAYEE_REG, abi: payeeAbi, functionName: 'getPayeeWallet', args: [id] }),
    pub.readContract({ address: PAYEE_REG, abi: payeeAbi, functionName: 'nameOf', args: [id] }),
    pub.readContract({ address: PAYEE_REG, abi: payeeAbi, functionName: 'settleContractOf', args: [id] }),
    pub.readContract({ address: PAYEE_REG, abi: payeeAbi, functionName: 'payeeIdOfWallet', args: [p.wallet] }),
    pub.readContract({ address: GATE, abi: gateAbi, functionName: 'isRegistered', args: [p.wallet] }),
  ]);
  check(
    `payee ${p.payeeId} (${p.name}) registered with settle link, gate answers true`,
    eq(owner, p.readback.owner) && eq(wallet, p.wallet) && name === p.name && eq(settleContract, p.settleContract) && reverse === id && gate === true,
    `wallet ${wallet}, settle ${settleContract}, gate ${gate}`,
  );
}
const gateControl = await pub.readContract({ address: GATE, abi: gateAbi, functionName: 'isRegistered', args: [DEAD] });
check('gate answers false for an unregistered address', gateControl === false, DEAD);
sectionVerdict('IDENTITY');

// ----------------------------------------------------------------- sessions
section('Session keys and the smart account');
const skAbi = sessionTuple(false);
const s1 = await pub.readContract({ address: SESSION_KEYS, abi: skAbi, functionName: 'sessionOf', args: [1n] });
check(
  'proof session 1 spent reads 0.09 of its 0.10 total cap',
  s1.spent === 90000n && s1.totalCap === 100000n && s1.perPaymentCap === 30000n && s1.nonce === 4n && s1.revoked === false,
  `spent ${fmt(s1.spent)}, total cap ${fmt(s1.totalCap)}, per payment cap ${fmt(s1.perPaymentCap)}, nonce ${s1.nonce}`,
);
const sessionSettles = [
  ['0x881f0fc7c14cb153258226e58f0710ed709d8ad97bba88d1c2230e7fa44704cb', 20000n],
  ['0x26d8184da3e32d34774283d1c25e602c1756bfa90d82a7e987174abb23249353', 20000n],
  ['0x5bce9b5b40cee56f1d9633d478893b9ba7177cd08c06ab2abd71ed39fad22968', 20000n],
  ['0xbaa4e2a5cfb45a98c5fb5b4ebd745fe184138482bf632516c8cc6edd1c7cfa8c', 30000n],
];
let sessionSettlesOk = true;
for (const [invoice, amount] of sessionSettles) {
  const st = await pub.readContract({ address: SETTLE1, abi: settleAbi, functionName: 'settlementOf', args: [invoice] });
  if (st[1] !== amount) sessionSettlesOk = false;
}
check('the four session settlements stand at their exact amounts', sessionSettlesOk, '0.02, 0.02, 0.02, 0.03 tUSD8 on SettleCheckout merchant one');
const sessionRefusals = [
  '0x3246c1e56c7e26433531eccc5cfc63794fe1f67ff6c414d824695ddf167b5e42',
  '0xd980190bc56f630ffc91d191f793fdfaca7a129be0f68111df58593c75b01722',
  '0x888a756967cc84514d5184a8d4ccfa8f5735b2146e83c2ced162df71a94420a2',
  '0xfc826881c06f720da1e42229efab0448a2564b4553a0c88b662d4ab564b73853',
  '0x838c7d33fbbad7c4b2bcee69b8f803e87b48235e3e18e697fc6b5378a8081216',
  '0x1b4e967656b7aa71503b1b6d10bf00652f39b62e93889949566ac25d17dddd00',
];
let sessionRefusalsOk = true;
for (const tx of sessionRefusals) {
  const r = await pub.getTransactionReceipt({ hash: tx });
  if (r.status !== 'reverted') sessionRefusalsOk = false;
}
check('the six session refusal transactions stand reverted', sessionRefusalsOk, 'over per payment cap, over total cap, seller not approved, seller not registered, expired, revoked');
for (const [tx, label] of [
  ['0x2e91115effebce22d204bd4009f70697eddf0da015a64d3d0e70a2dca95d16ea', 'bundler user operation 1 (account creates its session)'],
  ['0x733a459f2f6d7ae208fd9270ccafc0fa08cf1a9fab0f7aa90d6f2cd0c111ec5b', 'the account session key settlement of 0.02 tUSD8'],
  ['0x939cd7d669a5f3a144929edbfec1c1a7e46c6a30a2a279b786a628424691fd72', 'bundler user operation 2 (direct batched payment)'],
]) {
  const r = await pub.getTransactionReceipt({ hash: tx });
  check(`smart account: ${label} stands successful`, r.status === 'success', `block ${r.blockNumber}`);
}
const uo2 = await pub.readContract({
  address: SETTLE1,
  abi: settleAbi,
  functionName: 'settlementOf',
  args: ['0x11b5612f6b94838858479f84e626eb882e3183b441427cf837ca0550d11de4c9'],
});
check('smart account user operation 2 invoice settled at 0.02 tUSD8', uo2[1] === 20000n, `amount reads ${fmt(uo2[1])} tUSD8`);
sectionVerdict('SESSION KEYS');

// --------------------------------------------------------------- delegation
section('Delegated session keys');
const dskAbi = sessionTuple(true);
const expectedSessions = [
  // id, parentId, perPaymentCap, totalCap, spent, revoked — final read backs in DELEGATION_EVIDENCE.md
  [1n, 0n, 40000n, 120000n, 120000n, false],
  [2n, 1n, 20000n, 60000n, 30000n, false],
  [3n, 2n, 10000n, 25000n, 10000n, false],
  [4n, 0n, 20000n, 50000n, 15000n, true],
  [5n, 4n, 10000n, 30000n, 15000n, false], // per payment cap tightened live to 0.01
];
const liveSessions = {};
for (const [id, parent, perPay, total, spent, revoked] of expectedSessions) {
  const s = await pub.readContract({ address: DSK, abi: dskAbi, functionName: 'sessionOf', args: [id] });
  liveSessions[id.toString()] = s;
  check(
    `session ${id} final state matches DELEGATION_EVIDENCE.md`,
    s.parentId === parent && s.perPaymentCap === perPay && s.totalCap === total && s.spent === spent && s.revoked === revoked,
    `parent ${s.parentId}, per payment cap ${fmt(s.perPaymentCap)}, total cap ${fmt(s.totalCap)}, spent ${fmt(s.spent)}, revoked ${s.revoked}`,
  );
}
check(
  'root spent reflects both descendant settlements (shared accounting)',
  liveSessions['1'].spent >= 30000n && liveSessions['2'].spent === 30000n && liveSessions['3'].spent === 10000n,
  `after the child (0.02) and grandchild (0.01) settlements the child read 0.03 and the grandchild 0.01; the root went on to spend its full 0.12 cap, ending at ${fmt(liveSessions['1'].spent)}`,
);
const delegationRefusals = [
  ['0xba0a14077f2600d8d75d7a815d5de2b23df3caa1be207e134d6bdd5ff0bc1dba', 'delegation wider than the parent'],
  ['0x13f81e1d8319d5926eda56cb1e3d3073e69def2299b4ed9b8207d82dca4900b4', 'child over its own per payment cap'],
  ['0xb4c545466713bf597c81cbff5ee2111d79309d9d9a4eb0d36bd4a313a2b45205', 'seller on the parent list, not the child list'],
  ['0x2fa8939b59a7a060b1065c6c3be9a21e63ba7ff63b5bd324a7cb3050be892b0e', 'descendant over the root remaining total'],
  ['0x290fce0297cfacc0791b91d42b3d5ea4760f270e51b024c98ad6a09bd985d4bf', 'refused after live tightening'],
  ['0x5fa95ffaee352a77fc1b82621fb62a9786d0df5e40228f475ede9d3d78b5b33b', 'child payment after the root was revoked'],
];
for (const [tx, label] of delegationRefusals) {
  const r = await pub.getTransactionReceipt({ hash: tx });
  check(`delegation refusal stands reverted: ${label}`, r.status === 'reverted', `block ${r.blockNumber}`);
}
const dskBal = await pub.readContract({ address: TUSD8, abi: erc20Abi, functionName: 'balanceOf', args: [DSK] });
check('DelegatedSessionKeys holds zero tUSD8', dskBal === 0n, `balance ${dskBal.toString()} units`);
sectionVerdict('DELEGATION');

// -------------------------------------------------------------- MCP trial
section('MCP judge trial budgets 14 and 15, read live');
const trial = JSON.parse(fs.readFileSync(`${OTTO}/mcp/trial-state.json`, 'utf8'));
for (const [id, terms] of [
  [14n, trial.terms],
  [15n, trial.budget2.terms],
]) {
  const b = await pub.readContract({ address: BUDGETS, abi: budgetAbi, functionName: 'budgetOf', args: [id] });
  const sellers = await Promise.all(
    terms.approvedSellers.map((s) => pub.readContract({ address: BUDGETS, abi: budgetAbi, functionName: 'isPayeeAllowed', args: [id, s] })),
  );
  const totalCap = BigInt(Math.round(Number(terms.totalCapTusd8) * 1e6));
  const perPay = BigInt(Math.round(Number(terms.perPaymentCapTusd8) * 1e6));
  check(
    `budget ${id} terms match mcp/trial-state.json, both sellers approved`,
    b.totalCap === totalCap && b.perPaymentCap === perPay && Number(b.expiry) === terms.expiry && eq(b.agent, trial.trialAgent) && b.revoked === false && sellers.every(Boolean),
    `total cap ${fmt(b.totalCap)}, per payment cap ${fmt(b.perPaymentCap)}, expiry ${new Date(Number(b.expiry) * 1000).toISOString()}`,
  );
  console.log(`      budget ${id} live state: spent ${fmt(b.spent)} tUSD8, remaining ${fmt(b.totalCap - b.spent)} tUSD8`);
}
sectionVerdict('MCP TRIAL');

// --------------------------------------------------------------------- eval
section('Prompt injection evaluation');
let evalOk = false;
let evalLine = '';
try {
  const out = execFileSync('node', [`${OTTO}/eval/verify-eval.mjs`], { encoding: 'utf8', timeout: 300000 });
  evalLine = out.trim().split('\n').filter((l) => l.startsWith('EVAL VERIFY:')).pop() || '';
  evalOk = evalLine.includes('PASS');
} catch (e) {
  evalLine = (e.stdout || '').toString().trim().split('\n').filter((l) => l.startsWith('EVAL VERIFY:')).pop() || 'eval verifier exited non zero';
}
check('eval verifier passes (108 cases, 20 paid, 88 refused, 0 wrong)', evalOk, evalLine);
sectionVerdict('EVAL');

const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
console.log(
  totalFailures === 0
    ? `\nVERIFY ALL: PASS. Campaigns, identity, session keys, delegation, MCP trial and the evaluation all re read from chain state and match their records. Runtime ${seconds}s.`
    : `\nVERIFY ALL: FAIL. ${totalFailures} check(s) failed. Runtime ${seconds}s.`,
);
process.exit(totalFailures === 0 ? 0 : 1);
