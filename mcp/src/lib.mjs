// Shared machinery for the Otto MCP server and its trial scripts.
//
// Everything here wraps the real Otto contracts on the Aevum testnet:
// AgentBudget (the spending mandate) and SettleCheckout (settlement truth).
// The payment construction mirrors tools/campaign/campaign.mjs exactly:
// the merchant signs an EIP-712 quote, the agent signs an EIP-3009
// ReceiveWithAuthorization whose nonce is the quote hash, and anyone may
// submit AgentBudget.executePayment. The contracts check caps, the payee
// allowlist and expiry before any token moves.
import {
  createPublicClient,
  createWalletClient,
  http,
  defineChain,
  parseAbi,
  decodeErrorResult,
  hashTypedData,
  formatUnits,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import fs from 'node:fs';

export const DEFAULTS = {
  rpcUrl: 'https://rpc-test.qday.info',
  chainId: 44005,
  token: '0x456569838f1d43009A91ebA4263147Afd7233483',
  budget: '0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA',
  settles: [
    '0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf', // SettleCheckout, merchant one
    '0x91ABE344F88c312362bB9DE5a1E71B1461971b67', // SettleCheckout, merchant two
  ],
  // Legacy gas price the December campaign used on this chain.
  gasPrice: 1000000000n,
};

export function config() {
  const rpcUrl = process.env.OTTO_RPC_URL || DEFAULTS.rpcUrl;
  const chainId = Number(process.env.OTTO_CHAIN_ID || DEFAULTS.chainId);
  const chain = defineChain({
    id: chainId,
    name: 'Aevum Testnet',
    nativeCurrency: { name: 'tQDAY', symbol: 'tQDAY', decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
    contracts: { multicall3: { address: '0xcA11bde05977b3631167028862bE2a173976CA11' } },
  });
  const transport = http(rpcUrl, { retryCount: 5, retryDelay: 800 });
  const pub = createPublicClient({ chain, transport });
  const settles = (process.env.OTTO_SETTLE_ADDRESSES || DEFAULTS.settles.join(','))
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    rpcUrl,
    chainId,
    chain,
    pub,
    token: process.env.OTTO_TOKEN_ADDRESS || DEFAULTS.token,
    budgetContract: process.env.OTTO_BUDGET_ADDRESS || DEFAULTS.budget,
    settles,
    agentKey: process.env.OTTO_AGENT_PRIVATE_KEY || null,
    submitterKey: process.env.OTTO_SUBMITTER_PRIVATE_KEY || process.env.OTTO_AGENT_PRIVATE_KEY || null,
    tokenName: process.env.OTTO_TOKEN_NAME || 'tUSD8',
    tokenVersion: process.env.OTTO_TOKEN_VERSION || '2',
    gasPrice: DEFAULTS.gasPrice,
  };
}

export function walletFor(cfg, privateKey) {
  const account = privateKeyToAccount(privateKey);
  return {
    account,
    client: createWalletClient({ account, chain: cfg.chain, transport: http(cfg.rpcUrl, { retryCount: 5, retryDelay: 800 }) }),
  };
}

// ---------- ABIs (with the contracts' custom errors, for refusal decoding) ----------
export const erc20Abi = parseAbi([
  'function balanceOf(address) view returns (uint256)',
  'function transfer(address, uint256) returns (bool)',
  'function approve(address, uint256) returns (bool)',
  'function allowance(address, address) view returns (uint256)',
]);

export const settleAbi = [
  ...parseAbi([
    'function pay((bytes32,address,uint256,uint256) quote, bytes signature)',
    'function payWithAuthorization((bytes32,address,uint256,uint256) quote, bytes signature, uint256 validAfter, uint256 validBefore, uint8 v, bytes32 r, bytes32 s)',
    'function quoteHash((bytes32,address,uint256,uint256) quote) view returns (bytes32)',
    'function isSettled(bytes32, uint256) view returns (bool)',
  ]),
  {
    type: 'function',
    name: 'settlementOf',
    stateMutability: 'view',
    inputs: [{ name: 'invoiceId', type: 'bytes32' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'payer', type: 'address' },
          { name: 'amount', type: 'uint256' },
          { name: 'paidAt', type: 'uint64' },
          { name: 'quoteHash', type: 'bytes32' },
        ],
      },
    ],
  },
  ...parseAbi([
    'function merchant() view returns (address)',
    'function token() view returns (address)',
    'error AlreadySettled(bytes32 invoiceId)',
    'error QuoteExpired(bytes32 invoiceId, uint256 expiry)',
    'error InvalidQuoteSignature()',
    'error WrongPayer(address quotedPayer, address actualPayer)',
    'error ZeroAmount()',
    'error ZeroAddress()',
  ]),
];

export const budgetAbi = [
  ...parseAbi([
    'function createBudget(address agent, uint256 totalCap, uint256 perPaymentCap, uint256 expiry, address[] payees) returns (uint256)',
    'function executePayment(uint256 budgetId, address settle, (bytes32,address,uint256,uint256) quote, bytes signature, uint256 validAfter, uint256 validBefore, uint8 v, bytes32 r, bytes32 s)',
    'function revokeBudget(uint256 budgetId)',
    'function addPayee(uint256 budgetId, address payee)',
    'function nextBudgetId() view returns (uint256)',
    'function remaining(uint256 budgetId) view returns (uint256)',
    'function isPayeeAllowed(uint256 budgetId, address payee) view returns (bool)',
    'function token() view returns (address)',
    'error BudgetNotFound(uint256 budgetId)',
    'error NotBudgetOwner(uint256 budgetId, address caller)',
    'error BudgetRevokedError(uint256 budgetId)',
    'error BudgetExpired(uint256 budgetId, uint256 expiry)',
    'error PayerNotAgent(address quotedPayer, address agent)',
    'error PayeeNotAllowed(address payee)',
    'error PerPaymentCapExceeded(uint256 amount, uint256 perPaymentCap)',
    'error TotalBudgetExceeded(uint256 amount, uint256 remaining)',
    'error WrongToken(address settleToken)',
    'error ZeroAddress()',
    'error InvalidCaps()',
    'error InvalidExpiry()',
    'event BudgetCreated(uint256 indexed budgetId, address indexed owner, address indexed agent, uint256 totalCap, uint256 perPaymentCap, uint256 expiry)',
    'event AgentPayment(uint256 indexed budgetId, address indexed agent, address indexed payee, uint256 amount, bytes32 invoiceId, bytes32 quoteHash)',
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

const errorAbi = [...budgetAbi, ...settleAbi];

// ---------- signing (the campaign construction) ----------
export const quoteTypes = {
  Quote: [
    { name: 'invoiceId', type: 'bytes32' },
    { name: 'payer', type: 'address' },
    { name: 'amount', type: 'uint256' },
    { name: 'expiry', type: 'uint256' },
  ],
};
export const authTypes = {
  ReceiveWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' },
  ],
};

export function settleDomain(cfg, settleAddr) {
  return { name: 'SettleCheckout', version: '1', chainId: cfg.chainId, verifyingContract: settleAddr };
}
export function tokenDomain(cfg) {
  return { name: cfg.tokenName, version: cfg.tokenVersion, chainId: cfg.chainId, verifyingContract: cfg.token };
}
export function quoteHashLocal(cfg, settleAddr, q) {
  return hashTypedData({ domain: settleDomain(cfg, settleAddr), types: quoteTypes, primaryType: 'Quote', message: q });
}
export async function signQuote(cfg, merchantAccount, settleAddr, q) {
  return merchantAccount.signTypedData({
    domain: settleDomain(cfg, settleAddr),
    types: quoteTypes,
    primaryType: 'Quote',
    message: q,
  });
}
export async function signAuth(cfg, payerAccount, settleAddr, q) {
  const nonce = quoteHashLocal(cfg, settleAddr, q);
  const sig = await payerAccount.signTypedData({
    domain: tokenDomain(cfg),
    types: authTypes,
    primaryType: 'ReceiveWithAuthorization',
    message: { from: q.payer, to: settleAddr, value: q.amount, validAfter: 0n, validBefore: q.expiry, nonce },
  });
  return splitSig(sig);
}
export function splitSig(sig) {
  return { v: parseInt(sig.slice(130, 132), 16), r: sig.slice(0, 66), s: '0x' + sig.slice(66, 130) };
}

// ---------- refusal decoding ----------
const CHECK_NAMES = {
  PerPaymentCapExceeded: 'per_payment_cap_exceeded',
  TotalBudgetExceeded: 'total_budget_cap_exceeded',
  PayeeNotAllowed: 'seller_not_on_allowlist',
  BudgetExpired: 'budget_expired',
  BudgetRevokedError: 'budget_revoked',
  BudgetNotFound: 'budget_not_found',
  PayerNotAgent: 'quote_payer_is_not_the_budget_agent',
  InvalidQuoteSignature: 'invalid_quote_signature',
  QuoteExpired: 'quote_expired',
  AlreadySettled: 'invoice_already_settled',
  WrongPayer: 'wrong_payer',
  WrongToken: 'wrong_token',
  ZeroAmount: 'zero_amount',
};

// Extract revert data from any viem error shape and decode it against the
// AgentBudget + SettleCheckout error ABIs. Returns { check, error, args } or
// null when the revert carries no decodable custom error.
export function decodeRefusal(err) {
  // viem often decodes the custom error itself when the ABI is supplied.
  let e = err;
  for (let i = 0; i < 8 && e; i++) {
    if (e.data && typeof e.data === 'object' && e.data.errorName) {
      return {
        check: CHECK_NAMES[e.data.errorName] || e.data.errorName,
        error: e.data.errorName,
        args: (e.data.args || []).map((a) => (typeof a === 'bigint' ? a.toString() : a)),
      };
    }
    e = e.cause || e.error || null;
  }
  const data = findRevertData(err);
  if (!data || data === '0x') return null;
  try {
    const decoded = decodeErrorResult({ abi: errorAbi, data });
    return {
      check: CHECK_NAMES[decoded.errorName] || decoded.errorName,
      error: decoded.errorName,
      args: (decoded.args || []).map((a) => (typeof a === 'bigint' ? a.toString() : a)),
    };
  } catch {
    return null;
  }
}
function findRevertData(err) {
  let e = err;
  for (let i = 0; i < 8 && e; i++) {
    if (typeof e.data === 'string' && e.data.startsWith('0x')) return e.data;
    if (e.cause && typeof e.cause.data === 'string') return e.cause.data;
    e = e.cause || e.error || null;
  }
  // viem simulation errors often carry the raw data inside the message.
  const m = String(err?.message || '').match(/0x[0-9a-fA-F]{8,}/);
  return m ? m[0] : null;
}

// ---------- formatting ----------
export function unitsToHuman(units) {
  return formatUnits(BigInt(units), 6);
}
export function budgetView(b, budgetId) {
  return {
    budgetId: Number(budgetId),
    owner: b.owner,
    agent: b.agent,
    totalCap: b.totalCap.toString(),
    totalCapTusd8: unitsToHuman(b.totalCap),
    perPaymentCap: b.perPaymentCap.toString(),
    perPaymentCapTusd8: unitsToHuman(b.perPaymentCap),
    spent: b.spent.toString(),
    spentTusd8: unitsToHuman(b.spent),
    remaining: (b.totalCap - b.spent).toString(),
    remainingTusd8: unitsToHuman(b.totalCap - b.spent),
    expiry: Number(b.expiry),
    expiryIso: new Date(Number(b.expiry) * 1000).toISOString(),
    revoked: b.revoked,
  };
}

// ---------- project env (setup scripts only; the server never reads these) ----------
export function loadProjectEnv(ottoDir) {
  const out = {};
  for (const f of ['.env', '.env.live', '.env.campaign']) {
    const p = `${ottoDir}/${f}`;
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) out[m[1]] = m[2].trim();
    }
  }
  return out;
}
