// Otto delegated session keys live proof driver.
// Proves DelegatedSessionKeys on the Aevum testnet (chain 44005): a three
// level delegation tree (root -> child -> grandchild) with narrowing only
// delegation, shared accounting read back at every level, genuine
// settlements by the child and the grandchild, and real refusal
// transactions for every new bound: a wider delegation attempt, a child
// payment over its own per payment cap, a child payment to a seller on the
// parent's list but not the child's, a descendant payment refused by the
// root's exhausted total, a payment refused only after the owner tightened
// the session live, and a child payment after the root was revoked.
// A second, smaller tree carries the tightening and revocation proofs so
// the first tree's accounting stays clean.
// Every transaction is appended to a ledger as its receipt lands, and
// every claim is re-read from chain state before it is recorded.
// Keys come from the otto env files and a local keys file at runtime and
// are never printed.
// Usage: node delegation-proof.mjs [all|deploy|setup|settle|refuse] (default all)
import {
  createPublicClient,
  createWalletClient,
  http,
  defineChain,
  parseAbi,
  decodeEventLog,
  keccak256,
  toBytes,
  encodeFunctionData,
  hashTypedData,
} from 'viem';
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const OTTO = (process.env.OTTO_DIR || fileURLToPath(new URL('../../', import.meta.url))).replace(/\/+$/, '');
const OUT_DIR = `${OTTO}/tools/delegation`;
fs.mkdirSync(OUT_DIR, { recursive: true });
const LEDGER = `${OUT_DIR}/delegation-ledger.jsonl`;
const STATE = `${OUT_DIR}/delegation-state.json`;
const LOCAL_KEYS = `${OUT_DIR}/.delegation-keys.json`; // local only, never committed

function loadEnv(path) {
  const out = {};
  for (const line of fs.readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}
const env = {
  ...loadEnv(`${OTTO}/.env`),
  ...loadEnv(`${OTTO}/.env.live`),
  ...loadEnv(`${OTTO}/.env.campaign`),
};

const RPC = 'https://rpc-test.qday.info';
const chain = defineChain({
  id: 44005,
  name: 'Aevum Testnet',
  nativeCurrency: { name: 'tQDAY', symbol: 'tQDAY', decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});
const pub = createPublicClient({ chain, transport: http(RPC, { retryCount: 5, retryDelay: 800 }) });
const GAS_PRICE = 1000000000n; // 1 gwei, the going legacy rate on this chain

const TUSD8 = '0x456569838f1d43009A91ebA4263147Afd7233483';
const SETTLE1 = '0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf';
const SETTLE2 = '0x91ABE344F88c312362bB9DE5a1E71B1461971b67';
const GATE = '0xB5B4726F096245aC75056E7649d72bed5587f763';

// ---- local proof keys (the session keys of both trees) ----
let localKeys;
if (fs.existsSync(LOCAL_KEYS)) {
  localKeys = JSON.parse(fs.readFileSync(LOCAL_KEYS, 'utf8'));
} else {
  localKeys = {
    rootKey: generatePrivateKey(),
    childKey: generatePrivateKey(),
    grandKey: generatePrivateKey(),
    rootKey2: generatePrivateKey(),
  };
  fs.writeFileSync(LOCAL_KEYS, JSON.stringify(localKeys, null, 2));
}

const acct = {
  deployer: privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY),
  merchant1: privateKeyToAccount(env.MERCHANT_PRIVATE_KEY),
  merchant2: privateKeyToAccount(env.MERCHANT2_PRIVATE_KEY),
  funder: privateKeyToAccount(env.PAYER_PRIVATE_KEY), // payer1 funds both trees
  rootKey: privateKeyToAccount(localKeys.rootKey),
  childKey: privateKeyToAccount(localKeys.childKey),
  grandKey: privateKeyToAccount(localKeys.grandKey),
  rootKey2: privateKeyToAccount(localKeys.rootKey2),
};
const wallets = {};
for (const [name, account] of Object.entries(acct)) {
  wallets[name] = createWalletClient({ account, chain, transport: http(RPC, { retryCount: 5, retryDelay: 800 }) });
}

// ---- state ----
let state = {};
if (fs.existsSync(STATE)) state = JSON.parse(fs.readFileSync(STATE, 'utf8'));
function saveState() {
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
}
function log(entry) {
  fs.appendFileSync(LEDGER, JSON.stringify(entry) + '\n');
  console.log(JSON.stringify(entry));
}

// ---- ABIs ----
const erc20Abi = parseAbi([
  'function balanceOf(address) view returns (uint256)',
  'function transfer(address, uint256) returns (bool)',
  'function approve(address, uint256) returns (bool)',
  'function allowance(address, address) view returns (uint256)',
]);
const settleAbi = parseAbi([
  'function isSettled(bytes32, uint256) view returns (bool)',
  'function merchant() view returns (address)',
]);
const gateAbi = parseAbi(['function isRegistered(address payee) view returns (bool)']);
const dskArtifact = JSON.parse(
  fs.readFileSync(`${OTTO}/contracts/out/DelegatedSessionKeys.sol/DelegatedSessionKeys.json`, 'utf8')
);
const dskAbi = dskArtifact.abi;
const settleArtifact = JSON.parse(fs.readFileSync(`${OTTO}/contracts/out/SettleCheckout.sol/SettleCheckout.json`, 'utf8'));
const settleAbiFull = settleArtifact.abi;

const DSK = () => state.dsk;
const GAS = {
  approve: 80000n,
  create: 500000n,
  delegate: 500000n,
  execute: 500000n,
  refuse: 500000n,
  deploy: 2500000n,
  transfer: 60000n,
  manage: 120000n,
};

// ---- sending (one sender at a time; every send waits for its receipt) ----
async function sendAndLog(from, txArgs, meta) {
  const hash = await wallets[from].sendTransaction({ ...txArgs, gasPrice: GAS_PRICE, type: 'legacy' });
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000, pollingInterval: 500 });
  log({ ...meta, tx: hash, block: Number(r.blockNumber), status: r.status, gasUsed: r.gasUsed.toString() });
  return { hash, receipt: r };
}
function sessionIdFromReceipt(r) {
  for (const l of r.logs) {
    try {
      const ev = decodeEventLog({ abi: dskAbi, data: l.data, topics: l.topics });
      if (ev.eventName === 'SessionCreated') return Number(ev.args.sessionId);
    } catch {}
  }
  return null;
}

// ---- signing ----
const quoteTypes = {
  Quote: [
    { name: 'invoiceId', type: 'bytes32' },
    { name: 'payer', type: 'address' },
    { name: 'amount', type: 'uint256' },
    { name: 'expiry', type: 'uint256' },
  ],
};
const intentTypes = {
  PaymentIntent: [
    { name: 'sessionId', type: 'uint256' },
    { name: 'settle', type: 'address' },
    { name: 'quoteHash', type: 'bytes32' },
    { name: 'amount', type: 'uint256' },
    { name: 'nonce', type: 'uint256' },
    { name: 'deadline', type: 'uint256' },
  ],
};
const settleDomain = (settleAddr) => ({ name: 'SettleCheckout', version: '1', chainId: 44005, verifyingContract: settleAddr });
const dskDomain = () => ({ name: 'OttoDelegatedSessionKeys', version: '1', chainId: 44005, verifyingContract: DSK() });
async function signQuote(merchantAcct, settleAddr, q) {
  return merchantAcct.signTypedData({ domain: settleDomain(settleAddr), types: quoteTypes, primaryType: 'Quote', message: q });
}
function quoteHashLocal(settleAddr, q) {
  return hashTypedData({ domain: settleDomain(settleAddr), types: quoteTypes, primaryType: 'Quote', message: q });
}
async function signIntent(sessionAcct, intent) {
  return sessionAcct.signTypedData({ domain: dskDomain(), types: intentTypes, primaryType: 'PaymentIntent', message: intent });
}
const invoiceId = (tag) => keccak256(toBytes(`otto-delegation-${tag}`));
async function nowTs() {
  const b = await pub.getBlock();
  return Number(b.timestamp);
}

async function buildPayment({ sessionId, settleAddr, merchantAcct, sessionAcct, tag, amount, nonce, quoteExpiry }) {
  const q = { invoiceId: invoiceId(tag), payer: DSK(), amount, expiry: BigInt(quoteExpiry) };
  const sig = await signQuote(merchantAcct, settleAddr, q);
  const intent = {
    sessionId: BigInt(sessionId),
    settle: settleAddr,
    quoteHash: quoteHashLocal(settleAddr, q),
    amount,
    nonce: BigInt(nonce),
    deadline: BigInt(quoteExpiry),
  };
  const sessionSig = await signIntent(sessionAcct, intent);
  const data = encodeFunctionData({
    abi: dskAbi,
    functionName: 'executePayment',
    args: [
      settleAddr,
      { invoiceId: q.invoiceId, payer: q.payer, amount: q.amount, expiry: q.expiry },
      sig,
      {
        sessionId: intent.sessionId,
        settle: intent.settle,
        quoteHash: intent.quoteHash,
        amount: intent.amount,
        nonce: intent.nonce,
        deadline: intent.deadline,
      },
      sessionSig,
    ],
  });
  return { q, data };
}

async function readSession(sessionId) {
  const s = await pub.readContract({ address: DSK(), abi: dskAbi, functionName: 'sessionOf', args: [BigInt(sessionId)] });
  const pick = (obj, idx) => obj[idx] ?? obj;
  return {
    owner: s.owner ?? s[0],
    sessionKey: s.sessionKey ?? s[1],
    funder: s.funder ?? s[2],
    parentId: Number(s.parentId ?? s[3]),
    perPaymentCap: s.perPaymentCap ?? s[4],
    totalCap: s.totalCap ?? s[5],
    spent: s.spent ?? s[6],
    expiry: s.expiry ?? s[7],
    nonce: s.nonce ?? s[8],
    revoked: s.revoked ?? s[9],
  };
}

async function expectSettlement(meta, from, payment) {
  const already = await pub.readContract({
    address: meta.settle,
    abi: settleAbi,
    functionName: 'isSettled',
    args: [payment.q.invoiceId, payment.q.amount],
  });
  if (already) {
    log({ ...meta, class: meta.class + '-already-settled', invoice: payment.q.invoiceId });
    return;
  }
  const { hash, receipt: r } = await sendAndLog(from, { to: DSK(), data: payment.data, gas: GAS.execute }, meta);
  if (r.status !== 'success') throw new Error(`settlement ${meta.class} failed: ${hash}`);
  const settled = await pub.readContract({
    address: meta.settle,
    abi: settleAbi,
    functionName: 'isSettled',
    args: [payment.q.invoiceId, payment.q.amount],
  });
  if (!settled) throw new Error(`settlement ${meta.class} not confirmed on chain`);
}

async function expectRefusal(meta, from, txArgs, invoice, amount) {
  const { hash, receipt: r } = await sendAndLog(from, txArgs, meta);
  if (r.status !== 'reverted') throw new Error(`refusal ${meta.class} did NOT revert: ${hash}`);
  const settled = await pub.readContract({ address: meta.settle, abi: settleAbi, functionName: 'isSettled', args: [invoice, amount] });
  if (settled) throw new Error(`refusal ${meta.class} invoice shows SETTLED: ${hash}`);
  return hash;
}

// ================= DEPLOY =================
async function deploy() {
  if (state.dsk) {
    log({ kind: 'deploy', class: 'already-deployed', contract: state.dsk });
    return;
  }
  const hash = await wallets.deployer.deployContract({
    abi: dskAbi,
    bytecode: dskArtifact.bytecode.object,
    args: [TUSD8, GATE],
    gas: GAS.deploy,
    gasPrice: GAS_PRICE,
  });
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (r.status !== 'success') throw new Error(`deployment failed: ${hash}`);
  state.dsk = r.contractAddress;
  log({ kind: 'deploy', class: 'deploy-delegated-session-keys', tx: hash, block: Number(r.blockNumber), status: r.status, contract: state.dsk });
  saveState();
}

// ================= SETUP =================
async function setup() {
  const now = await nowTs();
  const g1 = await pub.readContract({ address: GATE, abi: gateAbi, functionName: 'isRegistered', args: [acct.merchant1.address] });
  const g2 = await pub.readContract({ address: GATE, abi: gateAbi, functionName: 'isRegistered', args: [acct.merchant2.address] });
  log({ kind: 'check', class: 'gate', merchant1: g1, merchant2: g2 });
  if (!g1 || !g2) throw new Error('gate answers are not as expected');

  // Dust for the session keys that send management calls (delegations).
  for (const name of ['rootKey', 'childKey', 'rootKey2']) {
    const bal = await pub.getBalance({ address: acct[name].address });
    if (bal < 2000000000000000n) {
      await sendAndLog('deployer', { to: acct[name].address, value: 3000000000000000n, gas: GAS.transfer }, { kind: 'setup', class: `fund-${name}-native` });
    }
  }

  // The funder approves the contract for both trees' total caps.
  const allowance = await pub.readContract({
    address: TUSD8,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [acct.funder.address, DSK()],
  });
  if (allowance < 170000n) {
    const approveData = encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [DSK(), 170000n] });
    await sendAndLog('funder', { to: TUSD8, data: approveData, gas: GAS.approve }, { kind: 'setup', class: 'funder-approve', amount: '170000' });
  }

  // Tree 1: root (per payment 0.04, total 0.12, sellers merchant1+merchant2).
  if (!state.rootId) {
    const data = encodeFunctionData({
      abi: dskAbi,
      functionName: 'createSession',
      args: [acct.rootKey.address, acct.funder.address, 40000n, 120000n, BigInt(now + 7200), [acct.merchant1.address, acct.merchant2.address]],
    });
    const { receipt: r } = await sendAndLog('deployer', { to: DSK(), data, gas: GAS.create }, { kind: 'setup', class: 'create-root' });
    state.rootId = sessionIdFromReceipt(r);
    if (!state.rootId) throw new Error('root SessionCreated not found');
    saveState();
  }
  const root = await readSession(state.rootId);
  log({ kind: 'setup', class: 'root-created', sessionId: state.rootId, perPaymentCap: root.perPaymentCap.toString(), totalCap: root.totalCap.toString(), expiry: root.expiry.toString() });

  // Child, delegated by the root session key itself (per payment 0.02,
  // total 0.06, sellers merchant1 only: a strict subset of the root's).
  if (!state.childId) {
    const data = encodeFunctionData({
      abi: dskAbi,
      functionName: 'delegateSession',
      args: [BigInt(state.rootId), acct.childKey.address, 20000n, 60000n, root.expiry, [acct.merchant1.address]],
    });
    const { receipt: r } = await sendAndLog('rootKey', { to: DSK(), data, gas: GAS.delegate }, { kind: 'setup', class: 'delegate-child', parent: state.rootId });
    state.childId = sessionIdFromReceipt(r);
    if (!state.childId) throw new Error('child SessionCreated not found');
    saveState();
  }
  // Grandchild, delegated by the child session key (per payment 0.01,
  // total 0.025, sellers merchant1).
  if (!state.grandId) {
    const data = encodeFunctionData({
      abi: dskAbi,
      functionName: 'delegateSession',
      args: [BigInt(state.childId), acct.grandKey.address, 10000n, 25000n, root.expiry, [acct.merchant1.address]],
    });
    const { receipt: r } = await sendAndLog('childKey', { to: DSK(), data, gas: GAS.delegate }, { kind: 'setup', class: 'delegate-grandchild', parent: state.childId });
    state.grandId = sessionIdFromReceipt(r);
    if (!state.grandId) throw new Error('grandchild SessionCreated not found');
    saveState();
  }

  // Tree 2: root2 (per payment 0.02, total 0.05) and child2 (per payment
  // 0.02, total 0.03), for the tightening and revocation proofs.
  if (!state.root2Id) {
    const data = encodeFunctionData({
      abi: dskAbi,
      functionName: 'createSession',
      args: [acct.rootKey2.address, acct.funder.address, 20000n, 50000n, BigInt(now + 7200), [acct.merchant1.address]],
    });
    const { receipt: r } = await sendAndLog('deployer', { to: DSK(), data, gas: GAS.create }, { kind: 'setup', class: 'create-root2' });
    state.root2Id = sessionIdFromReceipt(r);
    if (!state.root2Id) throw new Error('root2 SessionCreated not found');
    saveState();
  }
  const root2 = await readSession(state.root2Id);
  if (!state.child2Id) {
    const data = encodeFunctionData({
      abi: dskAbi,
      functionName: 'delegateSession',
      args: [BigInt(state.root2Id), acct.childKey.address, 20000n, 30000n, root2.expiry, [acct.merchant1.address]],
    });
    const { receipt: r } = await sendAndLog('rootKey2', { to: DSK(), data, gas: GAS.delegate }, { kind: 'setup', class: 'delegate-child2', parent: state.root2Id });
    state.child2Id = sessionIdFromReceipt(r);
    if (!state.child2Id) throw new Error('child2 SessionCreated not found');
    saveState();
  }

  for (const [label, id] of [['root', state.rootId], ['child', state.childId], ['grandchild', state.grandId], ['root2', state.root2Id], ['child2', state.child2Id]]) {
    const s = await readSession(id);
    log({
      kind: 'verify',
      class: `session-${label}`,
      sessionId: id,
      parentId: s.parentId,
      sessionKey: s.sessionKey,
      perPaymentCap: s.perPaymentCap.toString(),
      totalCap: s.totalCap.toString(),
      spent: s.spent.toString(),
    });
  }
}

// ================= SETTLEMENTS (tree 1) =================
async function settle() {
  const now = await nowTs();
  // S1: the child settles 0.02 to merchant1.
  {
    const p = await buildPayment({
      sessionId: state.childId, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.childKey,
      tag: 's1-child', amount: 20000n, nonce: 0, quoteExpiry: now + 3600,
    });
    await expectSettlement({ kind: 'settle', class: 'child-payment', session: state.childId, settle: SETTLE1, invoice: p.q.invoiceId, amount: '20000' }, 'deployer', p);
  }
  // S2: the grandchild settles 0.01 to merchant1.
  {
    const p = await buildPayment({
      sessionId: state.grandId, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.grandKey,
      tag: 's2-grandchild', amount: 10000n, nonce: 0, quoteExpiry: now + 3600,
    });
    await expectSettlement({ kind: 'settle', class: 'grandchild-payment', session: state.grandId, settle: SETTLE1, invoice: p.q.invoiceId, amount: '10000' }, 'deployer', p);
  }
  const root = await readSession(state.rootId);
  const child = await readSession(state.childId);
  const grand = await readSession(state.grandId);
  log({
    kind: 'verify',
    class: 'shared-accounting-after-settlements',
    rootSpent: root.spent.toString(),
    childSpent: child.spent.toString(),
    grandchildSpent: grand.spent.toString(),
  });
  if (root.spent !== 30000n || child.spent !== 30000n || grand.spent !== 10000n) {
    throw new Error(`shared accounting mismatch: root ${root.spent}, child ${child.spent}, grandchild ${grand.spent}`);
  }
}

// ================= REFUSALS =================
async function refuse() {
  const now = await nowTs();
  const root = await readSession(state.rootId);

  // R1: a delegation wider than the parent (per payment cap above the root's).
  {
    const data = encodeFunctionData({
      abi: dskAbi,
      functionName: 'delegateSession',
      args: [BigInt(state.rootId), acct.grandKey.address, 40001n, 40001n, root.expiry, [acct.merchant1.address]],
    });
    const { hash, receipt: r } = await sendAndLog('deployer', { to: DSK(), data, gas: GAS.delegate }, { kind: 'refuse', class: 'delegation-wider-than-parent', session: state.rootId });
    if (r.status !== 'reverted') throw new Error(`R1 wider delegation did NOT revert: ${hash}`);
  }

  // R2: a child payment over the child's own per payment cap (0.020001 > 0.02).
  {
    const p = await buildPayment({
      sessionId: state.childId, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.childKey,
      tag: 'r2-child-over-cap', amount: 20001n, nonce: 1, quoteExpiry: now + 3600,
    });
    await expectRefusal(
      { kind: 'refuse', class: 'child-over-per-payment-cap', session: state.childId, settle: SETTLE1, invoice: p.q.invoiceId, amount: '20001' },
      'deployer', { to: DSK(), data: p.data, gas: GAS.refuse }, p.q.invoiceId, 20001n
    );
  }

  // R3: a child payment to merchant2: on the root's list and registered,
  // but not on the child's list.
  {
    const p = await buildPayment({
      sessionId: state.childId, settleAddr: SETTLE2, merchantAcct: acct.merchant2, sessionAcct: acct.childKey,
      tag: 'r3-child-seller-not-on-child-list', amount: 5000n, nonce: 1, quoteExpiry: now + 3600,
    });
    await expectRefusal(
      { kind: 'refuse', class: 'seller-on-parent-list-not-child', session: state.childId, settle: SETTLE2, invoice: p.q.invoiceId, amount: '5000' },
      'deployer', { to: DSK(), data: p.data, gas: GAS.refuse }, p.q.invoiceId, 5000n
    );
  }

  // Setup for R4: the root spends its own remaining cap down (0.04 + 0.04
  // + 0.01), taking the root's subtree total to exactly its 0.12 cap while
  // the child and grandchild still hold room of their own.
  const rootPays = [
    { tag: 'r4-root-1', amount: 40000n, nonce: 0 },
    { tag: 'r4-root-2', amount: 40000n, nonce: 1 },
    { tag: 'r4-root-3', amount: 10000n, nonce: 2 },
  ];
  for (const rp of rootPays) {
    const p = await buildPayment({
      sessionId: state.rootId, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.rootKey,
      tag: rp.tag, amount: rp.amount, nonce: rp.nonce, quoteExpiry: now + 3600,
    });
    await expectSettlement(
      { kind: 'settle', class: 'root-spend-down', session: state.rootId, settle: SETTLE1, invoice: p.q.invoiceId, amount: rp.amount.toString() },
      'deployer', p
    );
  }
  {
    const rNow = await readSession(state.rootId);
    const cNow = await readSession(state.childId);
    const gNow = await readSession(state.grandId);
    log({
      kind: 'verify',
      class: 'accounting-before-root-bound-refusal',
      rootSpent: rNow.spent.toString(),
      rootTotalCap: rNow.totalCap.toString(),
      childRemaining: (cNow.totalCap - cNow.spent).toString(),
      grandchildRemaining: (gNow.totalCap - gNow.spent).toString(),
    });
    if (rNow.spent !== 120000n) throw new Error(`root spent is ${rNow.spent}, expected 120000 before R4`);
  }

  // R4: a grandchild payment inside the grandchild's and child's remaining
  // totals, refused because the root's total is exhausted.
  {
    const p = await buildPayment({
      sessionId: state.grandId, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.grandKey,
      tag: 'r4-grandchild-root-exhausted', amount: 5000n, nonce: 1, quoteExpiry: now + 3600,
    });
    await expectRefusal(
      { kind: 'refuse', class: 'descendant-over-root-remaining-total', session: state.grandId, settle: SETTLE1, invoice: p.q.invoiceId, amount: '5000' },
      'deployer', { to: DSK(), data: p.data, gas: GAS.refuse }, p.q.invoiceId, 5000n
    );
    const rNow = await readSession(state.rootId);
    if (rNow.spent !== 120000n) throw new Error('R4 moved the root accounting');
  }

  // R5 (tree 2): child2 pays 0.015 under its 0.02 per payment cap; the
  // owner then tightens that cap live to 0.01, and the same 0.015 is
  // refused afterwards. The session is never revoked.
  {
    const p = await buildPayment({
      sessionId: state.child2Id, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.childKey,
      tag: 'r5-child2-before-tighten', amount: 15000n, nonce: 0, quoteExpiry: now + 3600,
    });
    await expectSettlement(
      { kind: 'settle', class: 'child2-payment-before-tightening', session: state.child2Id, settle: SETTLE1, invoice: p.q.invoiceId, amount: '15000' },
      'deployer', p
    );
    const tightenData = encodeFunctionData({
      abi: dskAbi,
      functionName: 'tightenPerPaymentCap',
      args: [BigInt(state.child2Id), 10000n],
    });
    await sendAndLog('deployer', { to: DSK(), data: tightenData, gas: GAS.manage }, { kind: 'setup', class: 'tighten-child2-per-payment-cap', session: state.child2Id, newCap: '10000' });
    const c2 = await readSession(state.child2Id);
    if (c2.perPaymentCap !== 10000n || c2.revoked) throw new Error('tightening did not land as expected');
    const p2 = await buildPayment({
      sessionId: state.child2Id, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.childKey,
      tag: 'r5-child2-after-tighten', amount: 15000n, nonce: 1, quoteExpiry: now + 3600,
    });
    await expectRefusal(
      { kind: 'refuse', class: 'payment-refused-after-live-tightening', session: state.child2Id, settle: SETTLE1, invoice: p2.q.invoiceId, amount: '15000' },
      'deployer', { to: DSK(), data: p2.data, gas: GAS.refuse }, p2.q.invoiceId, 15000n
    );
  }

  // R6 (tree 2): the owner revokes root2; a child2 payment is refused by
  // the cascade even though child2 itself was never revoked.
  {
    const revokeData = encodeFunctionData({ abi: dskAbi, functionName: 'revokeSession', args: [BigInt(state.root2Id)] });
    await sendAndLog('deployer', { to: DSK(), data: revokeData, gas: GAS.manage }, { kind: 'setup', class: 'revoke-root2', session: state.root2Id });
    const c2 = await readSession(state.child2Id);
    if (c2.revoked) throw new Error('child2 itself shows revoked; the cascade proof needs it unrevoked');
    const p = await buildPayment({
      sessionId: state.child2Id, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.childKey,
      tag: 'r6-child2-after-root-revoke', amount: 5000n, nonce: 1, quoteExpiry: now + 3600,
    });
    await expectRefusal(
      { kind: 'refuse', class: 'child-payment-after-root-revoked', session: state.child2Id, settle: SETTLE1, invoice: p.q.invoiceId, amount: '5000' },
      'deployer', { to: DSK(), data: p.data, gas: GAS.refuse }, p.q.invoiceId, 5000n
    );
  }

  // Final read backs.
  for (const [label, id] of [['root', state.rootId], ['child', state.childId], ['grandchild', state.grandId], ['root2', state.root2Id], ['child2', state.child2Id]]) {
    const s = await readSession(id);
    log({
      kind: 'verify',
      class: `final-${label}`,
      sessionId: id,
      parentId: s.parentId,
      spent: s.spent.toString(),
      nonce: s.nonce.toString(),
      perPaymentCap: s.perPaymentCap.toString(),
      totalCap: s.totalCap.toString(),
      revoked: s.revoked,
    });
  }
  const bal = await pub.readContract({ address: TUSD8, abi: erc20Abi, functionName: 'balanceOf', args: [DSK()] });
  log({ kind: 'verify', class: 'contract-balance', balance: bal.toString() });
  if (bal !== 0n) throw new Error('the delegation contract holds a balance');
}

const phase = process.argv[2] || 'all';
if (phase === 'all' || phase === 'deploy') await deploy();
if (phase === 'all' || phase === 'setup') await setup();
if (phase === 'all' || phase === 'settle') await settle();
if (phase === 'all' || phase === 'refuse') await refuse();
console.log('DONE', phase);
