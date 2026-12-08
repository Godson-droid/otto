// Otto session keys live proof driver.
// Proves SessionKeys on the Aevum testnet (chain 44005): genuine settlements
// authorised by a dedicated session key, and real refusal transactions for
// every scope bound (per payment cap, total cap, seller not approved, seller
// not registered in the payee identity gate, expired session, revoked
// session). Then proves the ERC-4337 path: an OttoSmartAccount acting
// through QDay's bundler (EntryPoint v0.7) creates a session by user
// operation, the session key spends from the account under its scope, and
// the account pays a bill directly by user operation.
// Every transaction is appended to a ledger as its receipt lands, and every
// claim is re-read from chain state before it is recorded.
// Keys come from the otto env files at runtime and are never printed.
// Usage: node session-proof.mjs [all|setup|settle|refuse|account] (default all)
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
const OUT_DIR = `${OTTO}/tools/session`;
fs.mkdirSync(OUT_DIR, { recursive: true });
const LEDGER = `${OUT_DIR}/session-ledger.jsonl`;
const STATE = `${OUT_DIR}/session-state.json`;
const LOCAL_KEYS = `${OUT_DIR}/.session-keys.json`; // local only, never committed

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
const BUNDLER = 'https://bundler.qday.info';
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
const SESSIONS = '0xf16E620D4372EFf291f179d39f47a91783FFED88';
const ACCOUNT = '0xDbe6353e4CE2Fb109cce59BC78299eD3326900bd';
const ENTRYPOINT = '0x0000000071727De22E5E9d8BAf0edAc6f37da032';

// ---- local proof keys (session keys + the unregistered merchant) ----
let localKeys;
if (fs.existsSync(LOCAL_KEYS)) {
  localKeys = JSON.parse(fs.readFileSync(LOCAL_KEYS, 'utf8'));
} else {
  localKeys = {
    sessionKeyA: generatePrivateKey(),
    sessionKeyB: generatePrivateKey(),
    merchant3: generatePrivateKey(),
  };
  fs.writeFileSync(LOCAL_KEYS, JSON.stringify(localKeys, null, 2));
}

const acct = {
  deployer: privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY),
  merchant1: privateKeyToAccount(env.MERCHANT_PRIVATE_KEY),
  merchant2: privateKeyToAccount(env.MERCHANT2_PRIVATE_KEY),
  sessionKeyA: privateKeyToAccount(localKeys.sessionKeyA),
  sessionKeyB: privateKeyToAccount(localKeys.sessionKeyB),
  merchant3: privateKeyToAccount(localKeys.merchant3),
};
const deployerWallet = createWalletClient({
  account: acct.deployer,
  chain,
  transport: http(RPC, { retryCount: 5, retryDelay: 800 }),
});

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
  'function pay((bytes32,address,uint256,uint256) quote, bytes signature)',
  'function quoteHash((bytes32,address,uint256,uint256) quote) view returns (bytes32)',
  'function isSettled(bytes32, uint256) view returns (bool)',
  'function merchant() view returns (address)',
]);
// Full artifact ABIs (named tuple components, the campaign-proven encoding).
const sessionArtifact = JSON.parse(fs.readFileSync(`${OTTO}/contracts/out/SessionKeys.sol/SessionKeys.json`, 'utf8'));
const sessionAbi = sessionArtifact.abi;
const settleArtifact = JSON.parse(fs.readFileSync(`${OTTO}/contracts/out/SettleCheckout.sol/SettleCheckout.json`, 'utf8'));
const settleAbiFull = settleArtifact.abi;
const gateAbi = parseAbi(['function isRegistered(address payee) view returns (bool)']);
const accountAbi = parseAbi([
  'function execute(address dest, uint256 value, bytes func)',
  'function executeBatch(address[] dest, uint256[] value, bytes[] func)',
  'function owner() view returns (address)',
  'function getNonce() view returns (uint256)',
]);
const entryPointAbi = parseAbi([
  'function getNonce(address sender, uint192 key) view returns (uint256)',
  'function getUserOpHash((address,uint256,bytes,bytes,bytes32,uint256,bytes32,bytes,bytes) userOp) view returns (bytes32)',
]);

// ---- sending (deployer only; fresh nonce tracking with resync) ----
let deployerNonce = null;
async function initNonce() {
  deployerNonce = await pub.getTransactionCount({ address: acct.deployer.address, blockTag: 'pending' });
}
async function sendTx({ to, data, value = 0n, gas }) {
  if (deployerNonce === null) await initNonce();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const hash = await deployerWallet.sendTransaction({
        to,
        data,
        value,
        gas,
        gasPrice: GAS_PRICE,
        nonce: deployerNonce,
        type: 'legacy',
      });
      deployerNonce += 1;
      return hash;
    } catch (e) {
      if (attempt === 2) throw e;
      await initNonce();
    }
  }
}
async function sendAndLog(txArgs, meta) {
  const hash = await sendTx(txArgs);
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000, pollingInterval: 500 });
  log({ ...meta, tx: hash, block: Number(r.blockNumber), status: r.status, gasUsed: r.gasUsed.toString() });
  return { hash, receipt: r };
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
const sessionDomain = () => ({ name: 'OttoSessionKeys', version: '1', chainId: 44005, verifyingContract: SESSIONS });
async function signQuote(merchantAcct, settleAddr, q) {
  return merchantAcct.signTypedData({ domain: settleDomain(settleAddr), types: quoteTypes, primaryType: 'Quote', message: q });
}
function quoteHashLocal(settleAddr, q) {
  return hashTypedData({ domain: settleDomain(settleAddr), types: quoteTypes, primaryType: 'Quote', message: q });
}
async function signIntent(sessionAcct, intent) {
  return sessionAcct.signTypedData({ domain: sessionDomain(), types: intentTypes, primaryType: 'PaymentIntent', message: intent });
}
const invoiceId = (tag) => keccak256(toBytes(`otto-session-${tag}`));
async function nowTs() {
  const b = await pub.getBlock();
  return Number(b.timestamp);
}
const GAS = { approve: 80000n, create: 400000n, execute: 420000n, refuse: 420000n, deploy: 1200000n, transfer: 80000n, manage: 100000n };

function quoteArg(q) {
  return { invoiceId: q.invoiceId, payer: q.payer, amount: q.amount, expiry: q.expiry };
}
function intentArg(i) {
  return { sessionId: i.sessionId, settle: i.settle, quoteHash: i.quoteHash, amount: i.amount, nonce: i.nonce, deadline: i.deadline };
}
async function buildPayment({ sessionId, settleAddr, merchantAcct, sessionAcct, tag, amount, nonce, quoteExpiry }) {
  const q = { invoiceId: invoiceId(tag), payer: SESSIONS, amount, expiry: BigInt(quoteExpiry) };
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
    abi: sessionAbi,
    functionName: 'executePayment',
    args: [settleAddr, quoteArg(q), sig, intentArg(intent), sessionSig],
  });
  return { q, data };
}
async function sessionSpent(sessionId) {
  const s = await pub.readContract({ address: SESSIONS, abi: sessionAbi, functionName: 'sessionOf', args: [BigInt(sessionId)] });
  return { spent: s.spent ?? s[5], nonce: s.nonce ?? s[7], revoked: s.revoked ?? s[8] };
}
async function expectRefusal(meta, txArgs, invoice, amount) {
  const { hash, receipt: r } = await sendAndLog(txArgs, meta);
  if (r.status !== 'reverted') throw new Error(`refusal ${meta.class} did NOT revert: ${hash}`);
  const settled = await pub.readContract({ address: meta.settle, abi: settleAbi, functionName: 'isSettled', args: [invoice, amount] });
  if (settled) throw new Error(`refusal ${meta.class} invoice shows SETTLED: ${hash}`);
  return hash;
}

// ================= SETUP =================
async function setup() {
  const now = await nowTs();
  // Gate sanity: the two campaign merchants pass, the fresh merchant3 does not.
  const g1 = await pub.readContract({ address: GATE, abi: gateAbi, functionName: 'isRegistered', args: [acct.merchant1.address] });
  const g2 = await pub.readContract({ address: GATE, abi: gateAbi, functionName: 'isRegistered', args: [acct.merchant2.address] });
  const g3 = await pub.readContract({ address: GATE, abi: gateAbi, functionName: 'isRegistered', args: [acct.merchant3.address] });
  log({ kind: 'check', class: 'gate', merchant1: g1, merchant2: g2, merchant3: g3 });
  if (!g1 || !g2 || g3) throw new Error('gate answers are not as expected');

  if (!state.settle3) {
    const artifact = JSON.parse(fs.readFileSync(`${OTTO}/contracts/out/SettleCheckout.sol/SettleCheckout.json`, 'utf8'));
    const hash = await deployerWallet.deployContract({
      abi: settleAbiFull,
      bytecode: artifact.bytecode.object,
      args: [TUSD8, acct.merchant3.address],
      gas: GAS.deploy,
      gasPrice: GAS_PRICE,
    });
    const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000 });
    state.settle3 = r.contractAddress;
    log({ kind: 'setup', class: 'deploy-settle3', tx: hash, block: Number(r.blockNumber), status: r.status, settle3: state.settle3, merchant3: acct.merchant3.address });
    saveState();
  }

  if (!state.sessionA) {
    // Funder allowance: deployer approves SessionKeys for Session A's total cap.
    const approveData = encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [SESSIONS, 100000n] });
    await sendAndLog({ to: TUSD8, data: approveData, gas: GAS.approve }, { kind: 'setup', class: 'approve-sessions', amount: '100000' });
    const createData = encodeFunctionData({
      abi: sessionAbi,
      functionName: 'createSession',
      args: [acct.sessionKeyA.address, acct.deployer.address, 30000n, 100000n, BigInt(now + 2 * 3600), [acct.merchant1.address]],
    });
    const { receipt: r } = await sendAndLog({ to: SESSIONS, data: createData, gas: GAS.create }, { kind: 'setup', class: 'create-session-a' });
    for (const l of r.logs) {
      try {
        const ev = decodeEventLog({ abi: sessionAbi, data: l.data, topics: l.topics });
        if (ev.eventName === 'SessionCreated') state.sessionA = Number(ev.args.sessionId);
      } catch {}
    }
    if (!state.sessionA) throw new Error('SessionCreated not found for session A');
    log({ kind: 'setup', class: 'session-a-created', sessionId: state.sessionA, sessionKey: acct.sessionKeyA.address, funder: acct.deployer.address });
    saveState();
  }
}
// (settleAbiFull is loaded from the SettleCheckout artifact above.)

// ================= SETTLEMENTS =================
async function settle() {
  const now = await nowTs();
  const plan = [
    { tag: 'pay-1', amount: 20000n, nonce: 0 },
    { tag: 'pay-2', amount: 20000n, nonce: 1 },
    { tag: 'pay-3', amount: 20000n, nonce: 2 },
    { tag: 'pay-4', amount: 30000n, nonce: 3 },
  ];
  for (const p of plan) {
    const already = await pub.readContract({ address: SETTLE1, abi: settleAbi, functionName: 'isSettled', args: [invoiceId(p.tag), p.amount] });
    if (already) {
      log({ kind: 'settle', class: 'already-settled', invoice: invoiceId(p.tag), amount: p.amount.toString() });
      continue;
    }
    const { q, data } = await buildPayment({
      sessionId: state.sessionA, settleAddr: SETTLE1, merchantAcct: acct.merchant1,
      sessionAcct: acct.sessionKeyA, tag: p.tag, amount: p.amount, nonce: p.nonce, quoteExpiry: now + 3600,
    });
    const { hash, receipt: r } = await sendAndLog(
      { to: SESSIONS, data, gas: GAS.execute },
      { kind: 'settle', class: 'session-payment', session: state.sessionA, invoice: q.invoiceId, amount: p.amount.toString() }
    );
    if (r.status !== 'success') throw new Error(`settlement ${p.tag} failed: ${hash}`);
    const settled = await pub.readContract({ address: SETTLE1, abi: settleAbi, functionName: 'isSettled', args: [q.invoiceId, p.amount] });
    if (!settled) throw new Error(`settlement ${p.tag} not confirmed on chain`);
  }
  const s = await sessionSpent(state.sessionA);
  log({ kind: 'verify', class: 'session-a-state', spent: s.spent.toString(), nonce: s.nonce.toString(), revoked: s.revoked });
  if (s.spent !== 90000n) throw new Error(`session A spent is ${s.spent}, expected 90000`);
}

// ================= REFUSALS =================
async function refuse() {
  const now = await nowTs();
  const A = state.sessionA;

  // R1: over the per payment cap (30001 > 30000), everything else valid.
  {
    const { q, data } = await buildPayment({
      sessionId: A, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.sessionKeyA,
      tag: 'refuse-cap', amount: 30001n, nonce: 4, quoteExpiry: now + 3600,
    });
    await expectRefusal(
      { kind: 'refuse', class: 'over-per-payment-cap', session: A, settle: SETTLE1, invoice: q.invoiceId, amount: '30001' },
      { to: SESSIONS, data, gas: GAS.refuse }, q.invoiceId, 30001n
    );
  }
  // R2: total cap (20000 fits the per payment cap, only 10000 remains).
  {
    const { q, data } = await buildPayment({
      sessionId: A, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.sessionKeyA,
      tag: 'refuse-total', amount: 20000n, nonce: 4, quoteExpiry: now + 3600,
    });
    await expectRefusal(
      { kind: 'refuse', class: 'over-total-cap', session: A, settle: SETTLE1, invoice: q.invoiceId, amount: '20000' },
      { to: SESSIONS, data, gas: GAS.refuse }, q.invoiceId, 20000n
    );
  }
  // R3: seller not approved (merchant2 is registered, but not on session A's list).
  {
    const { q, data } = await buildPayment({
      sessionId: A, settleAddr: SETTLE2, merchantAcct: acct.merchant2, sessionAcct: acct.sessionKeyA,
      tag: 'refuse-notapproved', amount: 20000n, nonce: 4, quoteExpiry: now + 3600,
    });
    await expectRefusal(
      { kind: 'refuse', class: 'seller-not-approved', session: A, settle: SETTLE2, invoice: q.invoiceId, amount: '20000' },
      { to: SESSIONS, data, gas: GAS.refuse }, q.invoiceId, 20000n
    );
  }
  // R4: seller not registered (merchant3 added to the list, the gate fails closed).
  {
    const addData = encodeFunctionData({ abi: sessionAbi, functionName: 'addSeller', args: [BigInt(A), acct.merchant3.address] });
    await sendAndLog({ to: SESSIONS, data: addData, gas: GAS.manage }, { kind: 'setup', class: 'add-seller-merchant3', session: A });
    const { q, data } = await buildPayment({
      sessionId: A, settleAddr: state.settle3, merchantAcct: acct.merchant3, sessionAcct: acct.sessionKeyA,
      tag: 'refuse-notregistered', amount: 20000n, nonce: 4, quoteExpiry: now + 3600,
    });
    await expectRefusal(
      { kind: 'refuse', class: 'seller-not-registered', session: A, settle: state.settle3, invoice: q.invoiceId, amount: '20000' },
      { to: SESSIONS, data, gas: GAS.refuse }, q.invoiceId, 20000n
    );
  }
  // R5: expired session (session B with a 25 second life).
  {
    const createData = encodeFunctionData({
      abi: sessionAbi, functionName: 'createSession',
      args: [acct.sessionKeyA.address, acct.deployer.address, 30000n, 50000n, BigInt(now + 25), [acct.merchant1.address]],
    });
    const { receipt: r } = await sendAndLog({ to: SESSIONS, data: createData, gas: GAS.create }, { kind: 'setup', class: 'create-session-b-shortlived' });
    let sessionB = null;
    for (const l of r.logs) {
      try {
        const ev = decodeEventLog({ abi: sessionAbi, data: l.data, topics: l.topics });
        if (ev.eventName === 'SessionCreated') sessionB = Number(ev.args.sessionId);
      } catch {}
    }
    // Wait until the chain clock passes the expiry.
    for (;;) {
      const t = await nowTs();
      if (t > now + 25) break;
      await new Promise((res) => setTimeout(res, 4000));
    }
    const t2 = await nowTs();
    const { q, data } = await buildPayment({
      sessionId: sessionB, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.sessionKeyA,
      tag: 'refuse-expired', amount: 20000n, nonce: 0, quoteExpiry: t2 + 3600,
    });
    await expectRefusal(
      { kind: 'refuse', class: 'expired-session', session: sessionB, settle: SETTLE1, invoice: q.invoiceId, amount: '20000' },
      { to: SESSIONS, data, gas: GAS.refuse }, q.invoiceId, 20000n
    );
    state.sessionB = sessionB;
    saveState();
  }
  // R6 runs as its own function so an interrupted run can resume it alone.
  await refuseRevoked(now, A);
}

async function refuseRevoked(now, A) {
  // R6: revoked session (session C, revoked before the attempt). If a
  // previous run already created session C, adopt it from state.
  {
    let sessionC = state.sessionC ?? null;
    if (!sessionC) {
      const createData = encodeFunctionData({
        abi: sessionAbi, functionName: 'createSession',
        args: [acct.sessionKeyA.address, acct.deployer.address, 30000n, 50000n, BigInt(now + 7200), [acct.merchant1.address]],
      });
      const { receipt: r } = await sendAndLog({ to: SESSIONS, data: createData, gas: GAS.create }, { kind: 'setup', class: 'create-session-c' });
      for (const l of r.logs) {
        try {
          const ev = decodeEventLog({ abi: sessionAbi, data: l.data, topics: l.topics });
          if (ev.eventName === 'SessionCreated') sessionC = Number(ev.args.sessionId);
        } catch {}
      }
      state.sessionC = sessionC;
      saveState();
    }
    const before = await sessionSpent(sessionC);
    if (!before.revoked) {
      const revokeData = encodeFunctionData({ abi: sessionAbi, functionName: 'revokeSession', args: [BigInt(sessionC)] });
      await sendAndLog({ to: SESSIONS, data: revokeData, gas: GAS.manage }, { kind: 'setup', class: 'revoke-session-c', session: sessionC });
    }
    const { q, data } = await buildPayment({
      sessionId: sessionC, settleAddr: SETTLE1, merchantAcct: acct.merchant1, sessionAcct: acct.sessionKeyA,
      tag: 'refuse-revoked', amount: 20000n, nonce: 0, quoteExpiry: now + 3600,
    });
    await expectRefusal(
      { kind: 'refuse', class: 'revoked-session', session: sessionC, settle: SETTLE1, invoice: q.invoiceId, amount: '20000' },
      { to: SESSIONS, data, gas: GAS.refuse }, q.invoiceId, 20000n
    );
  }
  const s = await sessionSpent(A);
  log({ kind: 'verify', class: 'session-a-state-after-refusals', spent: s.spent.toString(), nonce: s.nonce.toString() });
  if (s.spent !== 90000n || s.nonce !== 4n) throw new Error('refusals moved session A accounting');
}

// ================= SMART ACCOUNT (ERC-4337) =================
async function bundlerRpc(method, params) {
  const res = await fetch(BUNDLER, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const j = await res.json();
  if (j.error) throw new Error(`bundler ${method}: ${JSON.stringify(j.error)}`);
  return j.result;
}
const hex = (n) => '0x' + BigInt(n).toString(16);
function packU128Pair(high, low) {
  return '0x' + (BigInt(high) << 128n | BigInt(low)).toString(16).padStart(64, '0');
}
async function sendUserOp(callData, meta) {
  const nonce = await pub.readContract({ address: ENTRYPOINT, abi: entryPointAbi, functionName: 'getNonce', args: [ACCOUNT, 0] });
  let op = {
    sender: ACCOUNT,
    nonce,
    initCode: '0x',
    callData,
    callGasLimit: 1200000n,
    verificationGasLimit: 600000n,
    preVerificationGas: 120000n,
    maxFeePerGas: 2000000000n,
    maxPriorityFeePerGas: 1000000000n,
    paymasterAndData: '0x',
    signature: '0x' + 'ff'.repeat(65),
  };
  // This bundler is Rundler: its v0.7 RPC shape keeps the gas fields split,
  // drops initCode and paymasterAndData, and uses optional factory and
  // paymaster fields instead. Neither the v0.6 shape nor the packed on chain
  // shape is accepted.
  const rpcOp = (o, signature) => ({
    sender: o.sender,
    nonce: hex(o.nonce),
    callData: o.callData,
    callGasLimit: hex(o.callGasLimit),
    verificationGasLimit: hex(o.verificationGasLimit),
    preVerificationGas: hex(o.preVerificationGas),
    maxFeePerGas: hex(o.maxFeePerGas),
    maxPriorityFeePerGas: hex(o.maxPriorityFeePerGas),
    signature,
  });
  // Try the bundler's own gas estimation; fall back to the fixed limits.
  try {
    const est = await bundlerRpc('eth_estimateUserOperationGas', [rpcOp(op, op.signature), ENTRYPOINT]);
    if (est) {
      if (est.callGasLimit) op.callGasLimit = BigInt(est.callGasLimit);
      if (est.verificationGasLimit) op.verificationGasLimit = BigInt(est.verificationGasLimit);
      if (est.preVerificationGas) op.preVerificationGas = BigInt(est.preVerificationGas);
      log({ kind: 'userop', class: 'gas-estimated', ...meta, callGasLimit: op.callGasLimit.toString(), verificationGasLimit: op.verificationGasLimit.toString(), preVerificationGas: op.preVerificationGas.toString() });
    }
  } catch (e) {
    log({ kind: 'userop', class: 'gas-estimate-failed', ...meta, error: String(e).slice(0, 200) });
  }
  const packed = {
    sender: op.sender,
    nonce: op.nonce,
    initCode: op.initCode,
    callData: op.callData,
    accountGasLimits: packU128Pair(op.verificationGasLimit, op.callGasLimit),
    preVerificationGas: op.preVerificationGas,
    gasFees: packU128Pair(op.maxPriorityFeePerGas, op.maxFeePerGas),
    paymasterAndData: op.paymasterAndData,
    signature: op.signature,
  };
  const packedTuple = [
    packed.sender, packed.nonce, packed.initCode, packed.callData,
    packed.accountGasLimits, packed.preVerificationGas, packed.gasFees,
    packed.paymasterAndData, packed.signature,
  ];
  const userOpHash = await pub.readContract({ address: ENTRYPOINT, abi: entryPointAbi, functionName: 'getUserOpHash', args: [packedTuple] });
  op.signature = await acct.deployer.signMessage({ message: { raw: userOpHash } });
  const returned = await bundlerRpc('eth_sendUserOperation', [rpcOp(op, op.signature), ENTRYPOINT]);
  if (returned.toLowerCase() !== userOpHash.toLowerCase()) {
    log({ kind: 'userop', class: 'hash-mismatch', ...meta, computed: userOpHash, returned });
  }
  let receipt = null;
  for (let i = 0; i < 60; i++) {
    receipt = await bundlerRpc('eth_getUserOperationReceipt', [userOpHash]);
    if (receipt) break;
    await new Promise((res) => setTimeout(res, 3000));
  }
  if (!receipt) throw new Error(`user operation ${meta.class} not mined in time`);
  const txHash = receipt.receipt.transactionHash;
  log({ kind: 'userop', class: meta.class, userOpHash, tx: txHash, success: receipt.success, block: Number(receipt.receipt.blockNumber) });
  if (!receipt.success) throw new Error(`user operation ${meta.class} failed on chain: ${txHash}`);
  return { userOpHash, txHash, receipt };
}

async function accountPhase() {
  const now = await nowTs();
  // Fund the account: native for prefund, tUSD8 to spend.
  if (!state.accountFunded) {
    await sendAndLog({ to: ACCOUNT, value: 20000000000000000n, gas: 100000n }, { kind: 'setup', class: 'fund-account-native', amount: '20000000000000000' });
    const transferData = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [ACCOUNT, 80000n] });
    await sendAndLog({ to: TUSD8, data: transferData, gas: GAS.transfer }, { kind: 'setup', class: 'fund-account-tusd8', amount: '80000' });
    state.accountFunded = true;
    saveState();
  }

  // UserOp 1: the account approves SessionKeys and creates its session.
  if (!state.accountSession) {
    const approveData = encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [SESSIONS, 50000n] });
    const createData = encodeFunctionData({
      abi: sessionAbi, functionName: 'createSession',
      args: [acct.sessionKeyB.address, ACCOUNT, 30000n, 50000n, BigInt(now + 7200), [acct.merchant1.address]],
    });
    const batch = encodeFunctionData({
      abi: accountAbi, functionName: 'executeBatch',
      args: [[TUSD8, SESSIONS], [0n, 0n], [approveData, createData]],
    });
    const { txHash } = await sendUserOp(batch, { class: 'account-creates-session' });
    const r = await pub.getTransactionReceipt({ hash: txHash });
    let sid = null;
    for (const l of r.logs) {
      try {
        const ev = decodeEventLog({ abi: sessionAbi, data: l.data, topics: l.topics });
        if (ev.eventName === 'SessionCreated') sid = Number(ev.args.sessionId);
      } catch {}
    }
    if (!sid) throw new Error('account session not found in user operation receipt');
    state.accountSession = sid;
    log({ kind: 'verify', class: 'account-session-created', sessionId: sid, owner: ACCOUNT, sessionKey: acct.sessionKeyB.address });
    saveState();
  }

  // The session key spends from the smart account, inside its scope.
  {
    const tag = 'acct-pay-1';
    const amount = 20000n;
    const already = await pub.readContract({ address: SETTLE1, abi: settleAbi, functionName: 'isSettled', args: [invoiceId(tag), amount] });
    if (!already) {
      const { q, data } = await buildPayment({
        sessionId: state.accountSession, settleAddr: SETTLE1, merchantAcct: acct.merchant1,
        sessionAcct: acct.sessionKeyB, tag, amount, nonce: 0, quoteExpiry: now + 3600,
      });
      const { hash, receipt: r } = await sendAndLog(
        { to: SESSIONS, data, gas: GAS.execute },
        { kind: 'settle', class: 'account-session-payment', session: state.accountSession, invoice: q.invoiceId, amount: amount.toString() }
      );
      if (r.status !== 'success') throw new Error(`account session payment failed: ${hash}`);
      const settled = await pub.readContract({ address: SETTLE1, abi: settleAbi, functionName: 'isSettled', args: [q.invoiceId, amount] });
      if (!settled) throw new Error('account session payment not confirmed on chain');
    }
    const bal = await pub.readContract({ address: TUSD8, abi: erc20Abi, functionName: 'balanceOf', args: [ACCOUNT] });
    log({ kind: 'verify', class: 'account-balance-after-session-payment', balance: bal.toString() });
  }

  // UserOp 2: the account pays a bill directly through the bundler.
  {
    const tag = 'acct-direct-1';
    const amount = 20000n;
    const already = await pub.readContract({ address: SETTLE1, abi: settleAbi, functionName: 'isSettled', args: [invoiceId(tag), amount] });
    if (!already) {
      const q = { invoiceId: invoiceId(tag), payer: ACCOUNT, amount, expiry: BigInt(now + 3600) };
      const sig = await signQuote(acct.merchant1, SETTLE1, q);
      const approveData = encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [SETTLE1, amount] });
      const payData = encodeFunctionData({ abi: settleAbiFull, functionName: 'pay', args: [quoteArg(q), sig] });
      const batch = encodeFunctionData({
        abi: accountAbi, functionName: 'executeBatch',
        args: [[TUSD8, SETTLE1], [0n, 0n], [approveData, payData]],
      });
      await sendUserOp(batch, { class: 'account-pays-bill' });
      const settled = await pub.readContract({ address: SETTLE1, abi: settleAbi, functionName: 'isSettled', args: [q.invoiceId, amount] });
      if (!settled) throw new Error('account direct payment not confirmed on chain');
      log({ kind: 'verify', class: 'account-direct-payment-settled', invoice: q.invoiceId, amount: amount.toString() });
    }
  }
}

const phase = process.argv[2] || 'all';
if (phase === 'all' || phase === 'setup') await setup();
if (phase === 'all' || phase === 'settle') await settle();
if (phase === 'all' || phase === 'refuse') await refuse();
if (phase === 'revoke') await refuseRevoked(await nowTs(), state.sessionA);
if (phase === 'all' || phase === 'account') await accountPhase();
console.log('DONE', phase);
