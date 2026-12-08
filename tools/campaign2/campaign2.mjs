// Otto Campaign 2 driver, adapted from the December 2026 Campaign 1 driver.
// Runs a second large verified live campaign on the Aevum testnet (chain
// 44005) through the same Otto deployment: over fifteen hundred settlements
// across every payment path and over a hundred refused attempts across every
// refusal class. Every transaction is appended to the Campaign 2 ledger in
// tools/campaign2 as its receipt lands.
// Keys come from the otto env files at runtime and are never printed.
// Usage: OTTO_DIR=<otto root> node campaign2.mjs [phase]   phase: smoke | all (default all)
import {
  createPublicClient,
  createWalletClient,
  http,
  defineChain,
  parseAbi,
  parseAbiItem,
  decodeEventLog,
  keccak256,
  toBytes,
  encodeAbiParameters,
  hashTypedData,
} from 'viem';
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Published copy of the driver that ran the campaign. Paths resolve
// relative to this file inside the repo; set OTTO_DIR to override.
const OTTO = process.env.OTTO_DIR || fileURLToPath(new URL('../../', import.meta.url)).replace(/\/+$/, '');
const OUT_DIR = `${OTTO}/tools/campaign2`;
fs.mkdirSync(OUT_DIR, { recursive: true });
const LEDGER = `${OUT_DIR}/ledger.jsonl`;
const SUMMARY = `${OUT_DIR}/summary.json`;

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
  contracts: { multicall3: { address: '0xcA11bde05977b3631167028862bE2a173976CA11' } },
});
const pub = createPublicClient({ chain, transport: http(RPC, { retryCount: 5, retryDelay: 800 }) });
const GAS_PRICE = 1000000000n; // 1 gwei, the going legacy rate on this chain

const TUSD8 = '0x456569838f1d43009A91ebA4263147Afd7233483';
const SETTLE1 = '0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf';
const SETTLE2 = '0x91ABE344F88c312362bB9DE5a1E71B1461971b67';
const BUDGETS = '0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA';

const acct = {
  deployer: privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY),
  merchant1: privateKeyToAccount(env.MERCHANT_PRIVATE_KEY),
  payer1: privateKeyToAccount(env.PAYER_PRIVATE_KEY),
  agent1: privateKeyToAccount(env.AGENT_PRIVATE_KEY),
  relayer: privateKeyToAccount(env.RELAYER_PRIVATE_KEY),
  merchant2: privateKeyToAccount(env.MERCHANT2_PRIVATE_KEY),
  agent2: privateKeyToAccount(env.AGENT2_PRIVATE_KEY),
  payer2: privateKeyToAccount(env.PAYER2_PRIVATE_KEY),
  stranger: privateKeyToAccount(generatePrivateKey()), // signing only, never funded
};
const wallets = {};
for (const [name, account] of Object.entries(acct)) {
  wallets[name] = createWalletClient({ account, chain, transport: http(RPC, { retryCount: 5, retryDelay: 800 }) });
}

const erc20Abi = parseAbi([
  'function balanceOf(address) view returns (uint256)',
  'function transfer(address, uint256) returns (bool)',
  'function approve(address, uint256) returns (bool)',
  'function DOMAIN_SEPARATOR() view returns (bytes32)',
]);
const settleAbi = parseAbi([
  'function pay((bytes32,address,uint256,uint256) quote, bytes signature)',
  'function payWithAuthorization((bytes32,address,uint256,uint256) quote, bytes signature, uint256 validAfter, uint256 validBefore, uint8 v, bytes32 r, bytes32 s)',
  'function quoteHash((bytes32,address,uint256,uint256) quote) view returns (bytes32)',
  'function settlementOf(bytes32) view returns ((address,uint256,uint64,bytes32))',
  'function isSettled(bytes32, uint256) view returns (bool)',
  'function merchant() view returns (address)',
  'function token() view returns (address)',
  'function DOMAIN_SEPARATOR() view returns (bytes32)',
]);
const budgetAbi = [
  ...parseAbi([
    'function createBudget(address agent, uint256 totalCap, uint256 perPaymentCap, uint256 expiry, address[] payees) returns (uint256)',
    'function executePayment(uint256 budgetId, address settle, (bytes32,address,uint256,uint256) quote, bytes signature, uint256 validAfter, uint256 validBefore, uint8 v, bytes32 r, bytes32 s)',
    'function revokeBudget(uint256 budgetId)',
    'function nextBudgetId() view returns (uint256)',
    'function remaining(uint256 budgetId) view returns (uint256)',
    'function isPayeeAllowed(uint256 budgetId, address payee) view returns (bool)',
    'event BudgetCreated(uint256 indexed budgetId, address indexed owner, address indexed agent, uint256 totalCap, uint256 perPaymentCap, uint256 expiry)',
  ]),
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

// ---------- ledger ----------
const doneInvoices = new Set();
let seq = 0;
if (fs.existsSync(LEDGER)) {
  seq = fs.readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).length;
}
function log(entry) {
  seq += 1;
  fs.appendFileSync(LEDGER, JSON.stringify({ seq, ...entry }) + '\n');
  if (entry.kind === 'settle') doneInvoices.add(entry.invoice);
}

// ---------- sending ----------
const nonces = {};
async function initNonce(name) {
  nonces[name] = await pub.getTransactionCount({ address: acct[name].address, blockTag: 'pending' });
}
async function send(name, { to, data, gas, value = 0n }) {
  if (nonces[name] === undefined) await initNonce(name);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const hash = await wallets[name].sendTransaction({
        to,
        data,
        value,
        gas,
        gasPrice: GAS_PRICE,
        nonce: nonces[name],
        type: 'legacy',
      });
      nonces[name] += 1;
      return hash;
    } catch (e) {
      if (attempt === 2) throw e;
      await initNonce(name); // resync and retry once or twice
    }
  }
}
async function receipt(hash) {
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000, pollingInterval: 500 });
  return r;
}
async function sendAndLog(name, txArgs, meta) {
  const hash = await send(name, txArgs);
  const r = await receipt(hash);
  log({ ...meta, tx: hash, block: Number(r.blockNumber), status: r.status, gasUsed: r.gasUsed.toString(), sender: name });
  return { hash, receipt: r };
}

// ---------- signing ----------
const quoteTypes = {
  Quote: [
    { name: 'invoiceId', type: 'bytes32' },
    { name: 'payer', type: 'address' },
    { name: 'amount', type: 'uint256' },
    { name: 'expiry', type: 'uint256' },
  ],
};
const authTypes = {
  ReceiveWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' },
  ],
};
function settleDomain(settleAddr) {
  return { name: 'SettleCheckout', version: '1', chainId: 44005, verifyingContract: settleAddr };
}
function tokenDomain() {
  return { name: 'tUSD8', version: '2', chainId: 44005, verifyingContract: TUSD8 };
}
function quoteHashLocal(settleAddr, q) {
  return hashTypedData({
    domain: settleDomain(settleAddr),
    types: quoteTypes,
    primaryType: 'Quote',
    message: q,
  });
}
async function signQuote(merchantAcct, settleAddr, q) {
  return merchantAcct.signTypedData({
    domain: settleDomain(settleAddr),
    types: quoteTypes,
    primaryType: 'Quote',
    message: q,
  });
}
async function signAuth(payerAcct, settleAddr, q, valueOverride) {
  const nonce = quoteHashLocal(settleAddr, q);
  const sig = await payerAcct.signTypedData({
    domain: tokenDomain(),
    types: authTypes,
    primaryType: 'ReceiveWithAuthorization',
    message: {
      from: q.payer,
      to: settleAddr,
      value: valueOverride !== undefined ? valueOverride : q.amount,
      validAfter: 0n,
      validBefore: q.expiry,
      nonce,
    },
  });
  return {
    v: parseInt(sig.slice(130, 132), 16),
    r: sig.slice(0, 66),
    s: '0x' + sig.slice(66, 130),
  };
}
function splitSig(sig) {
  return { v: parseInt(sig.slice(130, 132), 16), r: sig.slice(0, 66), s: '0x' + sig.slice(66, 130) };
}

// ---------- deterministic amounts ----------
let lcg = 123456789;
function rnd() {
  lcg = (lcg * 1103515245 + 12345) % 2147483648;
  return lcg / 2147483648;
}
function amountIn(min, max) {
  return BigInt(min + Math.floor(rnd() * (max - min)));
}
function invoiceId(tag) {
  return keccak256(toBytes(`otto-camp2-${tag}`));
}
async function nowTs() {
  const b = await pub.getBlock();
  return Number(b.timestamp);
}

// ---------- call builders ----------
import { encodeFunctionData } from 'viem';
function quoteArg(q) {
  return [q.invoiceId, q.payer, q.amount, q.expiry];
}
function gaslessData(settleAddr, q, sig, auth) {
  return encodeFunctionData({
    abi: settleAbi,
    functionName: 'payWithAuthorization',
    args: [quoteArg(q), sig, 0n, q.expiry, auth.v, auth.r, auth.s],
  });
}
function budgetData(budgetId, settleAddr, q, sig, auth) {
  return encodeFunctionData({
    abi: budgetAbi,
    functionName: 'executePayment',
    args: [BigInt(budgetId), settleAddr, quoteArg(q), sig, 0n, q.expiry, auth.v, auth.r, auth.s],
  });
}

const GAS = { gasless: 260000n, budget: 300000n, standard: 220000n, refuse: 400000n, transfer: 80000n, approve: 80000n, create: 320000n, revoke: 80000n };

// Invoices already settled in an earlier process (resume support).
if (fs.existsSync(LEDGER)) {
  for (const line of fs.readFileSync(LEDGER, 'utf8').split('\n')) {
    if (!line) continue;
    const e = JSON.parse(line);
    if (e.kind === 'settle') doneInvoices.add(e.invoice);
  }
}

// saved replay material for the double settlement class
const replayDirect = [];
const replayBudget = [];

async function settleGasless({ tag, settleAddr, merchantAcct, payerAcct, payerName, amount, expiry }) {
  const q = { invoiceId: invoiceId(tag), payer: payerAcct.address, amount, expiry };
  if (doneInvoices.has(q.invoiceId)) return null;
  const sig = await signQuote(merchantAcct, settleAddr, q);
  const auth = await signAuth(payerAcct, settleAddr, q);
  const { hash, receipt: r } = await sendAndLog(
    'relayer',
    { to: settleAddr, data: gaslessData(settleAddr, q, sig, auth), gas: GAS.gasless },
    { kind: 'settle', class: 'settled', path: 'gasless', settle: settleAddr, invoice: q.invoiceId, payer: payerName, amount: amount.toString() }
  );
  if (r.status !== 'success') throw new Error(`gasless settlement failed for ${tag}: ${hash}`);
  if (replayDirect.length < 6) replayDirect.push({ q, sig, auth, settleAddr, amount });
  return r;
}

async function settleViaBudget({ tag, budgetId, settleAddr, merchantAcct, agentAcct, agentName, amount, expiry }) {
  const q = { invoiceId: invoiceId(tag), payer: agentAcct.address, amount, expiry };
  if (doneInvoices.has(q.invoiceId)) return null;
  const sig = await signQuote(merchantAcct, settleAddr, q);
  const auth = await signAuth(agentAcct, settleAddr, q);
  const { hash, receipt: r } = await sendAndLog(
    'relayer',
    { to: BUDGETS, data: budgetData(budgetId, settleAddr, q, sig, auth), gas: GAS.budget },
    { kind: 'settle', class: 'settled', path: 'budget', budget: budgetId, settle: settleAddr, invoice: q.invoiceId, payer: agentName, amount: amount.toString() }
  );
  if (r.status !== 'success') throw new Error(`budget settlement failed for ${tag}: ${hash}`);
  if (budgetId === state.budgetIds.B1 && replayBudget.length < 6) replayBudget.push({ q, sig, auth, settleAddr, amount });
  return r;
}

async function settleStandard({ tag, amount, expiry }) {
  const q = { invoiceId: invoiceId(tag), payer: acct.payer1.address, amount, expiry };
  if (doneInvoices.has(q.invoiceId)) return null;
  const sig = await signQuote(acct.merchant1, SETTLE1, q);
  const data = encodeFunctionData({ abi: settleAbi, functionName: 'pay', args: [quoteArg(q), sig] });
  const { hash, receipt: r } = await sendAndLog(
    'payer1',
    { to: SETTLE1, data, gas: GAS.standard },
    { kind: 'settle', class: 'settled', path: 'standard', settle: SETTLE1, invoice: q.invoiceId, payer: 'payer1', amount: amount.toString() }
  );
  if (r.status !== 'success') throw new Error(`standard settlement failed for ${tag}: ${hash}`);
  return r;
}

async function refuse({ tag, cls, submitter, to, data, settleAddr, invoice, amount, budget }) {
  const { receipt: r } = await sendAndLog(
    submitter,
    { to, data, gas: GAS.refuse },
    { kind: 'refuse', class: cls, settle: settleAddr, invoice, amount: amount !== undefined ? amount.toString() : undefined, budget }
  );
  if (r.status !== 'reverted') throw new Error(`refusal ${tag} (${cls}) did NOT revert`);
  return r;
}

// ---------- balances and recycling ----------
async function tusd8(addr) {
  return pub.readContract({ address: TUSD8, abi: erc20Abi, functionName: 'balanceOf', args: [addr] });
}
async function topUpIfLow(roleName, roleAddr, funderName, funderAcct, min, topAmt, why) {
  const bal = await tusd8(roleAddr);
  if (bal >= BigInt(min)) return;
  // Campaign 2 note: the float migrates between the two merchants as batches
  // alternate between the two SettleCheckout contracts, so if the named
  // funder is momentarily empty the other merchant, then the deployer,
  // funds the recycle instead. Every transfer is ledgered with its true
  // sender, exactly as the single funder path was.
  const candidates = [[funderName, funderAcct]];
  for (const [n, a] of [['merchant1', acct.merchant1], ['merchant2', acct.merchant2], ['deployer', acct.deployer]]) {
    if (a.address !== funderAcct.address) candidates.push([n, a]);
  }
  for (const [fname, facct] of candidates) {
    const funderBal = await tusd8(facct.address);
    const amt = funderBal < BigInt(topAmt) ? funderBal : BigInt(topAmt);
    if (amt <= 0n) continue;
    const data = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [roleAddr, amt] });
    const { receipt: r } = await sendAndLog(
      fname,
      { to: TUSD8, data, gas: GAS.transfer },
      { kind: 'recycle', class: 'recycle', from: fname, toRole: roleName, amount: amt.toString(), why }
    );
    if (r.status !== 'success') throw new Error(`recycle to ${roleName} failed`);
    return;
  }
  throw new Error(`recycle funders exhausted for ${roleName}`);
}

async function runBatch(items, fn) {
  // Items run in waves: sign everything first (fast, local), then send from the
  // single submitter account in nonce order and await receipts as they land.
  for (const item of items) await fn(item);
}

// ---------- state ----------
const STATE_FILE = `${OUT_DIR}/state.json`;
let state = { phases: {}, budgetIds: {}, replayDirect: [], replayBudget: [] };
if (fs.existsSync(STATE_FILE)) state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
function saveState() {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}
function reviveQuote(q) {
  return { invoiceId: q.invoiceId, payer: q.payer, amount: BigInt(q.amount), expiry: BigInt(q.expiry) };
}
function storeQuote(q) {
  return { invoiceId: q.invoiceId, payer: q.payer, amount: q.amount.toString(), expiry: q.expiry.toString() };
}
// hook the replay capture into persisted state by wrapping the arrays
setInterval(() => {
  const rd = replayDirect.map((x) => ({ q: storeQuote(x.q), sig: x.sig, auth: x.auth, settleAddr: x.settleAddr, amount: x.amount.toString() }));
  const rb = replayBudget.map((x) => ({ q: storeQuote(x.q), sig: x.sig, auth: x.auth, settleAddr: x.settleAddr, amount: x.amount.toString() }));
  if (rd.length >= (state.replayDirect || []).length) state.replayDirect = rd;
  if (rb.length >= (state.replayBudget || []).length) state.replayBudget = rb;
  saveState();
}, 5000).unref();

function domainSeparator(domain) {
  return keccak256(
    encodeAbiParameters(
      [{ type: 'bytes32' }, { type: 'bytes32' }, { type: 'bytes32' }, { type: 'uint256' }, { type: 'address' }],
      [
        keccak256(toBytes('EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)')),
        keccak256(toBytes(domain.name)),
        keccak256(toBytes(domain.version)),
        44005n,
        domain.verifyingContract,
      ]
    )
  );
}

async function nativeTransfer(fromName, toAddr, amountWei) {
  const { receipt: r } = await sendAndLog(
    fromName,
    { to: toAddr, value: amountWei, gas: 21000n },
    { kind: 'setup', class: 'gas-funding', toRole: toAddr, amount: amountWei.toString() }
  );
  if (r.status !== 'success') throw new Error('native transfer failed');
}
async function tusd8Transfer(fromName, toAddr, amount, why) {
  const data = encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [toAddr, amount] });
  const { receipt: r } = await sendAndLog(
    fromName,
    { to: TUSD8, data, gas: GAS.transfer },
    { kind: 'setup', class: 'float-funding', toRole: toAddr, amount: amount.toString(), why }
  );
  if (r.status !== 'success') throw new Error('tusd8 funding transfer failed');
}

async function recordStartBalances() {
  const roles = ['deployer', 'merchant1', 'payer1', 'agent1', 'relayer', 'merchant2', 'agent2', 'payer2'];
  const out = {};
  for (const r of roles) out[r] = (await tusd8(acct[r].address)).toString();
  let total = 0n;
  for (const r of roles) total += BigInt(out[r]);
  for (const c of [SETTLE1, SETTLE2, BUDGETS]) total += await tusd8(c);
  state.startBalances = out;
  state.startTotal = total.toString();
  saveState();
}

async function setup() {
  if (state.phases.setup) return;
  await recordStartBalances();
  const T = 10n ** 18n;
  await nativeTransfer('deployer', acct.merchant1.address, T / 20n); // 0.05 tQDAY
  await nativeTransfer('deployer', acct.merchant2.address, T / 20n);
  await nativeTransfer('deployer', acct.relayer.address, (T * 35n) / 100n); // 0.35 tQDAY: the relayer submits nearly every Campaign 2 transaction
  await tusd8Transfer('merchant2', acct.agent2.address, 500000n, 'initial float for agent2');
  await tusd8Transfer('merchant1', acct.agent1.address, 200000n, 'float top up for agent1');
  state.phases.setup = true;
  saveState();
  console.log('setup done');
}

async function createBudgets() {
  if (state.phases.budgets) return;
  const now = await nowTs();
  const week = BigInt(now + 7 * 24 * 3600);
  const defs = [
    ['B1', acct.agent1.address, 20000000n, 100000n, week, [acct.merchant1.address]],
    ['B2', acct.agent2.address, 16000000n, 50000n, week, [acct.merchant1.address, acct.merchant2.address]],
    ['B3', acct.agent1.address, 300000n, 250000n, week, [acct.merchant1.address]],
    ['B4', acct.agent2.address, 6000000n, 100000n, week, [acct.merchant2.address]],
    ['B5', acct.agent1.address, 1000000n, 100000n, BigInt(now + 300), [acct.merchant1.address]],
    ['B6', acct.agent2.address, 1000000n, 100000n, week, [acct.merchant1.address]],
  ];
  for (const [name, agent, total, perPay, expiry, payees] of defs) {
    const data = encodeFunctionData({
      abi: budgetAbi,
      functionName: 'createBudget',
      args: [agent, total, perPay, expiry, payees],
    });
    const { receipt: r } = await sendAndLog(
      'deployer',
      { to: BUDGETS, data, gas: GAS.create },
      { kind: 'setup', class: 'budget-created', budgetName: name, totalCap: total.toString(), perPaymentCap: perPay.toString(), expiry: expiry.toString() }
    );
    if (r.status !== 'success') throw new Error(`budget ${name} creation failed`);
    let id = null;
    for (const lg of r.logs) {
      try {
        const dec = decodeEventLog({ abi: budgetAbi, data: lg.data, topics: lg.topics });
        if (dec.eventName === 'BudgetCreated') id = Number(dec.args.budgetId);
      } catch {}
    }
    if (id === null) throw new Error(`budget ${name} id not found in logs`);
    state.budgetIds[name] = id;
    if (name === 'B5') state.b5Expiry = Number(expiry);
    saveState();
    console.log('budget', name, 'id', id);
  }
  state.phases.budgets = true;
  saveState();
}

async function smoke() {
  if (state.phases.smoke) return;
  const settleDs = await pub.readContract({ address: SETTLE1, abi: settleAbi, functionName: 'DOMAIN_SEPARATOR' });
  const tokenDs = await pub.readContract({ address: TUSD8, abi: erc20Abi, functionName: 'DOMAIN_SEPARATOR' });
  if (settleDs !== domainSeparator(settleDomain(SETTLE1))) throw new Error('settle domain separator mismatch');
  if (tokenDs !== domainSeparator(tokenDomain())) throw new Error('token domain separator mismatch');
  const now = await nowTs();
  const q = { invoiceId: invoiceId('smoke-quotehash'), payer: acct.payer1.address, amount: 12345n, expiry: BigInt(now + 3600) };
  const onChain = await pub.readContract({ address: SETTLE1, abi: settleAbi, functionName: 'quoteHash', args: [quoteArg(q)] });
  if (onChain !== quoteHashLocal(SETTLE1, q)) throw new Error('quote hash mismatch');
  console.log('domain separators and quote hash verified against chain state');
  const expiry = BigInt(now + 3 * 3600);
  await settleGasless({ tag: 'g1-1', settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.payer1, payerName: 'payer1', amount: 20000n, expiry });
  await settleViaBudget({ tag: 'b1-1', budgetId: state.budgetIds.B1, settleAddr: SETTLE1, merchantAcct: acct.merchant1, agentAcct: acct.agent1, agentName: 'agent1', amount: 20000n, expiry });
  state.phases.smoke = true;
  saveState();
  console.log('smoke done');
}

async function batchBudget({ name, budgetName, settleAddr, merchantAcct, agentAcct, agentName, count, startIdx, amtMin, amtMax, funderName, funderAcct, roleAddr, recycleEvery = 10 }) {
  const key = `batch-${name}`;
  if (state.phases[key]) return;
  const budgetId = state.budgetIds[budgetName];
  const expiry = BigInt((await nowTs()) + 3 * 3600);
  for (let i = 0; i < count; i++) {
    if (i % recycleEvery === 0) {
      await topUpIfLow(agentName, roleAddr, funderName, funderAcct, 500000, 900000, `recycle during ${name}`);
    }
    await settleViaBudget({
      tag: `${name}-${startIdx + i}`,
      budgetId,
      settleAddr,
      merchantAcct,
      agentAcct,
      agentName,
      amount: amountIn(amtMin, amtMax),
      expiry,
    });
  }
  state.phases[key] = true;
  saveState();
  console.log(key, 'done', count);
}

async function batchGasless({ name, settleAddr, merchantAcct, payerAcct, payerName, count, startIdx, amtMin, amtMax, funderName, funderAcct, recycleEvery = 10 }) {
  const key = `batch-${name}`;
  if (state.phases[key]) return;
  const expiry = BigInt((await nowTs()) + 3 * 3600);
  for (let i = 0; i < count; i++) {
    if (i % recycleEvery === 0) {
      await topUpIfLow(payerName, payerAcct.address, funderName, funderAcct, 500000, 900000, `recycle during ${name}`);
    }
    await settleGasless({
      tag: `${name}-${startIdx + i}`,
      settleAddr,
      merchantAcct,
      payerAcct,
      payerName,
      amount: amountIn(amtMin, amtMax),
      expiry,
    });
  }
  state.phases[key] = true;
  saveState();
  console.log(key, 'done', count);
}

async function settlements() {
  const B = state.budgetIds;
  // Short lived budget first, while it is still live.
  await batchBudget({ name: 'b5', budgetName: 'B5', settleAddr: SETTLE1, merchantAcct: acct.merchant1, agentAcct: acct.agent1, agentName: 'agent1', count: 12, startIdx: 1, amtMin: 15000, amtMax: 25000, funderName: 'merchant1', funderAcct: acct.merchant1, roleAddr: acct.agent1.address });
  // Revocation target budget: settle some, revocation happens in the refusal phase order below.
  await batchBudget({ name: 'b6pre', budgetName: 'B6', settleAddr: SETTLE1, merchantAcct: acct.merchant1, agentAcct: acct.agent2, agentName: 'agent2', count: 10, startIdx: 1, amtMin: 15000, amtMax: 25000, funderName: 'merchant1', funderAcct: acct.merchant1, roleAddr: acct.agent2.address });
  // Small total cap budget: drain it exactly (3 x 0.10 against a 0.30 total).
  {
    const key = 'batch-b3';
    if (!state.phases[key]) {
      const expiry = BigInt((await nowTs()) + 3 * 3600);
      for (let i = 1; i <= 3; i++) {
        await settleViaBudget({ tag: `b3-${i}`, budgetId: B.B3, settleAddr: SETTLE1, merchantAcct: acct.merchant1, agentAcct: acct.agent1, agentName: 'agent1', amount: 100000n, expiry });
      }
      state.phases[key] = true;
      saveState();
      console.log(key, 'done');
    }
  }
  // Revoke B6 now that its pre revocation settlements are on chain.
  if (!state.phases.revokeB6) {
    const data = encodeFunctionData({ abi: budgetAbi, functionName: 'revokeBudget', args: [BigInt(B.B6)] });
    const { receipt: r } = await sendAndLog('deployer', { to: BUDGETS, data, gas: GAS.revoke }, { kind: 'setup', class: 'budget-revoked', budget: B.B6 });
    if (r.status !== 'success') throw new Error('revoke B6 failed');
    state.phases.revokeB6 = true;
    saveState();
    console.log('B6 revoked');
  }
  // Main volume.
  await batchBudget({ name: 'b1', budgetName: 'B1', settleAddr: SETTLE1, merchantAcct: acct.merchant1, agentAcct: acct.agent1, agentName: 'agent1', count: 570, startIdx: 2, amtMin: 10000, amtMax: 30000, funderName: 'merchant1', funderAcct: acct.merchant1, roleAddr: acct.agent1.address });
  await batchBudget({ name: 'b2a', budgetName: 'B2', settleAddr: SETTLE1, merchantAcct: acct.merchant1, agentAcct: acct.agent2, agentName: 'agent2', count: 220, startIdx: 1, amtMin: 10000, amtMax: 25000, funderName: 'merchant1', funderAcct: acct.merchant1, roleAddr: acct.agent2.address });
  await batchBudget({ name: 'b2b', budgetName: 'B2', settleAddr: SETTLE2, merchantAcct: acct.merchant2, agentAcct: acct.agent2, agentName: 'agent2', count: 140, startIdx: 1, amtMin: 10000, amtMax: 25000, funderName: 'merchant2', funderAcct: acct.merchant2, roleAddr: acct.agent2.address });
  await batchBudget({ name: 'b4', budgetName: 'B4', settleAddr: SETTLE2, merchantAcct: acct.merchant2, agentAcct: acct.agent2, agentName: 'agent2', count: 110, startIdx: 1, amtMin: 10000, amtMax: 30000, funderName: 'merchant2', funderAcct: acct.merchant2, roleAddr: acct.agent2.address });
  await batchGasless({ name: 'g1', settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.payer1, payerName: 'payer1', count: 200, startIdx: 2, amtMin: 10000, amtMax: 30000, funderName: 'merchant1', funderAcct: acct.merchant1 });
  await batchGasless({ name: 'g2', settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.payer2, payerName: 'payer2', count: 110, startIdx: 1, amtMin: 10000, amtMax: 30000, funderName: 'merchant1', funderAcct: acct.merchant1 });
  await batchGasless({ name: 'g3', settleAddr: SETTLE2, merchantAcct: acct.merchant2, payerAcct: acct.payer2, payerName: 'payer2', count: 85, startIdx: 1, amtMin: 10000, amtMax: 30000, funderName: 'merchant2', funderAcct: acct.merchant2 });
  // Standard path: one large approval, then pay calls from payer1.
  if (!state.phases.std) {
    const key = 'batch-std';
    const expiry = BigInt((await nowTs()) + 3 * 3600);
    const apData = encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [SETTLE1, 100000000n] });
    const { receipt: ar } = await sendAndLog('payer1', { to: TUSD8, data: apData, gas: GAS.approve }, { kind: 'setup', class: 'approval', settle: SETTLE1, amount: '100000000' });
    if (ar.status !== 'success') throw new Error('approval failed');
    for (let i = 1; i <= 120; i++) {
      if (i === 1 || i % 10 === 0) await topUpIfLow('payer1', acct.payer1.address, 'merchant1', acct.merchant1, 500000, 900000, 'recycle during std');
      await settleStandard({ tag: `std-${i}`, amount: amountIn(10000, 30000), expiry });
    }
    state.phases[key] = true;
    saveState();
    console.log(key, 'done');
  }
  state.phases.settlements = true;
  saveState();
}

async function refusals() {
  if (state.phases.refusals) return;
  const B = state.budgetIds;
  // Wait for the short lived budget to lapse if it has not yet.
  let now = await nowTs();
  if (now <= state.b5Expiry) {
    const waitS = state.b5Expiry - now + 5;
    console.log(`waiting ${waitS}s for B5 to expire`);
    await new Promise((res) => setTimeout(res, waitS * 1000));
  }
  const expiry = BigInt((await nowTs()) + 3 * 3600);
  const pastExpiry = BigInt((await nowTs()) - 3600);

  async function budgetAttempt({ tag, cls, budgetId, settleAddr, merchantAcct, payerAcct, amount, exp, quoteSigner, authValue }) {
    const q = { invoiceId: invoiceId(tag), payer: payerAcct.address, amount, expiry: exp };
    const sig = await signQuote(quoteSigner || merchantAcct, settleAddr, q);
    const auth = await signAuth(payerAcct, settleAddr, q, authValue);
    await refuse({ tag, cls, submitter: 'relayer', to: BUDGETS, data: budgetData(budgetId, settleAddr, q, sig, auth), settleAddr, invoice: q.invoiceId, amount, budget: budgetId });
  }
  async function gaslessAttempt({ tag, cls, settleAddr, merchantAcct, payerAcct, amount, exp, quoteSigner, authValue }) {
    const q = { invoiceId: invoiceId(tag), payer: payerAcct.address, amount, expiry: exp };
    const sig = await signQuote(quoteSigner || merchantAcct, settleAddr, q);
    const auth = await signAuth(payerAcct, settleAddr, q, authValue);
    await refuse({ tag, cls, submitter: 'relayer', to: settleAddr, data: gaslessData(settleAddr, q, sig, auth), settleAddr, invoice: q.invoiceId, amount });
  }

  for (let i = 1; i <= 14; i++) {
    await budgetAttempt({ tag: `r-perpay-${i}`, cls: 'over-per-payment-cap', budgetId: B.B1, settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.agent1, amount: amountIn(110000, 500000), exp: expiry });
  }
  console.log('refusals per payment cap done');
  for (let i = 1; i <= 12; i++) {
    await budgetAttempt({ tag: `r-total-${i}`, cls: 'over-total-cap', budgetId: B.B3, settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.agent1, amount: amountIn(10000, 200000), exp: expiry });
  }
  console.log('refusals total cap done');
  for (let i = 1; i <= 12; i++) {
    await budgetAttempt({ tag: `r-allow-${i}`, cls: 'seller-not-allowlisted', budgetId: B.B1, settleAddr: SETTLE2, merchantAcct: acct.merchant2, payerAcct: acct.agent1, amount: amountIn(15000, 25000), exp: expiry });
  }
  console.log('refusals allowlist done');
  for (let i = 1; i <= 12; i++) {
    await budgetAttempt({ tag: `r-expbud-${i}`, cls: 'expired-budget', budgetId: B.B5, settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.agent1, amount: amountIn(15000, 25000), exp: expiry });
  }
  console.log('refusals expired budget done');
  for (let i = 1; i <= 12; i++) {
    await gaslessAttempt({ tag: `r-expq-${i}`, cls: 'expired-quote', settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.payer1, amount: amountIn(15000, 25000), exp: pastExpiry });
  }
  console.log('refusals expired quote done');
  for (let i = 1; i <= 12; i++) {
    const delta = i % 2 === 0 ? 7000n : -5000n;
    const base = amountIn(20000, 28000);
    if (i <= 6) {
      await budgetAttempt({ tag: `r-wrongamt-${i}`, cls: 'wrong-amount', budgetId: B.B1, settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.agent1, amount: base, exp: expiry, authValue: base + delta });
    } else {
      await gaslessAttempt({ tag: `r-wrongamt-${i}`, cls: 'wrong-amount', settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.payer1, amount: base, exp: expiry, authValue: base + delta });
    }
  }
  console.log('refusals wrong amount done');
  for (let i = 1; i <= 14; i++) {
    if (i <= 7) {
      await budgetAttempt({ tag: `r-forged-${i}`, cls: 'forged-or-wrong-signer', budgetId: B.B1, settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.agent1, amount: amountIn(15000, 25000), exp: expiry, quoteSigner: acct.stranger });
    } else {
      await gaslessAttempt({ tag: `r-forged-${i}`, cls: 'forged-or-wrong-signer', settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.payer1, amount: amountIn(15000, 25000), exp: expiry, quoteSigner: acct.stranger });
    }
  }
  console.log('refusals forged signer done');
  for (let i = 1; i <= 12; i++) {
    await budgetAttempt({ tag: `r-revoked-${i}`, cls: 'revoked-budget', budgetId: B.B6, settleAddr: SETTLE1, merchantAcct: acct.merchant1, payerAcct: acct.agent2, amount: amountIn(15000, 25000), exp: expiry });
  }
  console.log('refusals revoked budget done');
  // Double settlement: replay captured settled material verbatim.
  const rdStored = (state.replayDirect || []).map((x) => ({ q: reviveQuote(x.q), sig: x.sig, auth: x.auth, settleAddr: x.settleAddr, amount: BigInt(x.amount) }));
  const rbStored = (state.replayBudget || []).map((x) => ({ q: reviveQuote(x.q), sig: x.sig, auth: x.auth, settleAddr: x.settleAddr, amount: BigInt(x.amount) }));
  const rd = rdStored.length >= replayDirect.length ? rdStored : replayDirect;
  const rb = rbStored.length >= replayBudget.length ? rbStored : replayBudget;
  if (rd.length < 6 || rb.length < 6) throw new Error(`replay material incomplete: direct ${rd.length}, budget ${rb.length}`);
  for (let i = 0; i < 6; i++) {
    const x = rd[i];
    await refuse({ tag: `r-double-g-${i + 1}`, cls: 'double-settlement', submitter: 'relayer', to: x.settleAddr, data: gaslessData(x.settleAddr, x.q, x.sig, x.auth), settleAddr: x.settleAddr, invoice: x.q.invoiceId, amount: x.amount });
  }
  for (let i = 0; i < 6; i++) {
    const x = rb[i];
    await refuse({ tag: `r-double-b-${i + 1}`, cls: 'double-settlement', submitter: 'relayer', to: BUDGETS, data: budgetData(B.B1, x.settleAddr, x.q, x.sig, x.auth), settleAddr: x.settleAddr, invoice: x.q.invoiceId, amount: x.amount, budget: B.B1 });
  }
  console.log('refusals double settlement done');
  state.phases.refusals = true;
  saveState();
}

async function main() {
  const phase = process.argv[2] || 'all';
  await setup();
  await createBudgets();
  await smoke();
  if (phase === 'smoke') {
    console.log('smoke phase complete');
    return;
  }
  await settlements();
  await refusals();
  const lines = fs.readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const settles = lines.filter((l) => l.kind === 'settle');
  const refuses = lines.filter((l) => l.kind === 'refuse');
  const byClass = {};
  for (const r of refuses) byClass[r.class] = (byClass[r.class] || 0) + 1;
  const summary = {
    settlements: settles.length,
    settlementVolumeUnits: settles.reduce((a, l) => a + BigInt(l.amount), 0n).toString(),
    refusals: refuses.length,
    refusalsByClass: byClass,
    budgets: state.budgetIds,
    contracts: { settle1: SETTLE1, settle2: SETTLE2, budgets: BUDGETS },
    startTotal: state.startTotal,
  };
  fs.writeFileSync(SUMMARY, JSON.stringify(summary, null, 2));
  console.log('CAMPAIGN COMPLETE', JSON.stringify(summary, null, 2));
}

main().catch((e) => {
  console.error('CAMPAIGN FAILED:', e.stack);
  process.exit(1);
});
