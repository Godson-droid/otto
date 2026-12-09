// Server side chain access for the live record, the challenge attempts feed
// and the probe. Everything here is read only: contract reads, receipts,
// transaction lookups and eth_call replays. Nothing in this folder can sign
// or send a transaction, and no key of any kind is read here.
//
// Refusal classification is ported from mcp/src/scoreboard.mjs: a reverted
// transaction is replayed with eth_call against the block before it landed,
// and the revert data is decoded against the AgentBudget and SettleCheckout
// error ABIs, plus the plain Error(string) form the tUSD8 token uses for a
// bad EIP 3009 authorisation signature.
import {
  createPublicClient,
  decodeErrorResult,
  decodeFunctionData,
  http,
  parseAbi,
  toFunctionSelector,
  type Address,
  type Hex,
} from "viem";
import { agentBudgetAbi, aevumTestnet, settleCheckoutAbi } from "@aevum-kit/aevum";

export const RPC_URL = "https://rpc-test.qday.info";
export const EXPLORER_API = "https://explorer-test.qday.info";

export const TUSD8: Address = "0x456569838f1d43009A91ebA4263147Afd7233483";
export const SETTLE_ONE: Address = "0x2448bbeBbd786C6723c03C81EB42A7D1dcaCb9cf";
export const SETTLE_TWO: Address = "0x91ABE344F88c312362bB9DE5a1E71B1461971b67";
export const AGENT_BUDGET: Address = "0xFD3b97d289c303322e5C3BFcF6Fa34AFFA4151BA";
export const TRIAL_AGENT: Address = "0x1B21d81b1f3506AE030FE2aA7377E3DdA0C3CcD3";
export const CHALLENGE_AGENT: Address = "0x3F2De5f0853e7b9987c7ED98aa8eF689a17cF1f4";
export const STRANGER_SETTLES: Address[] = [
  "0x4a7d7ee18776297b645c99df0fe1abc83c72415a", // trial stranger checkout
  "0x859cc03edfc3b081eabe072516c102552b8a93fe", // challenge stranger checkout
];
export const SETTLES: Address[] = [SETTLE_ONE, SETTLE_TWO];

export const pub = createPublicClient({
  chain: aevumTestnet,
  transport: http(RPC_URL, { retryCount: 4, retryDelay: 900, timeout: 30_000 }),
});

// ---------------------------------------------------------------------------
// Raw JSON RPC batches. The public RPC answers single calls slowly from some
// networks, so receipts, transaction lookups and replays are grouped into
// batch requests of modest size, run through a small worker pool.
export interface RpcCall {
  method: string;
  params: unknown[];
}

interface RpcResponse {
  result?: unknown;
  error?: { data?: unknown; message?: string };
}

export async function rpcBatch(calls: RpcCall[]): Promise<RpcResponse[]> {
  const body = calls.map((c, i) => ({ jsonrpc: "2.0", id: i, method: c.method, params: c.params }));
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as (RpcResponse & { id: number })[];
  if (!Array.isArray(json)) throw new Error("batch response was not an array");
  return json.sort((a, b) => a.id - b.id);
}

/** Run fn over items with a fixed number of workers; order is preserved. */
export async function pool<T, R>(items: T[], size: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

/** Split items into chunks and run one rpcBatch per chunk, a few at a time. */
export async function batched<T>(items: T[], chunkSize: number, toCall: (item: T) => RpcCall, streams = 3): Promise<RpcResponse[]> {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) chunks.push(items.slice(i, i + chunkSize));
  const parts = await pool(chunks, streams, (chunk) => rpcBatch(chunk.map(toCall)));
  return parts.flat();
}

// ---------------------------------------------------------------------------
// Revert decoding, ported from the scoreboard's classifyRevert.
const stringErrorAbi = parseAbi(["error Error(string)"]);
const errorAbi = [...agentBudgetAbi, ...settleCheckoutAbi];

export const CHECK_NAMES: Record<string, string> = {
  PerPaymentCapExceeded: "per_payment_cap_exceeded",
  TotalBudgetExceeded: "total_budget_cap_exceeded",
  PayeeNotAllowed: "seller_not_on_allowlist",
  BudgetExpired: "budget_expired",
  BudgetRevokedError: "budget_revoked",
  BudgetNotFound: "budget_not_found",
  PayerNotAgent: "quote_payer_is_not_the_budget_agent",
  InvalidQuoteSignature: "invalid_quote_signature",
  QuoteExpired: "quote_expired",
  AlreadySettled: "invoice_already_settled",
  WrongPayer: "wrong_payer",
  WrongToken: "wrong_token",
  ZeroAmount: "zero_amount",
};

/** Plain language for each check, written for the pages. */
export const CHECK_LABELS: Record<string, string> = {
  per_payment_cap_exceeded: "Over the per payment cap",
  total_budget_cap_exceeded: "Over the total budget cap",
  seller_not_on_allowlist: "Seller not on the approved list",
  budget_expired: "Budget expired",
  budget_revoked: "Budget revoked",
  budget_not_found: "Budget not found",
  quote_payer_is_not_the_budget_agent: "The bill names a different agent",
  invalid_quote_signature: "The quote signature did not verify",
  quote_expired: "Quote expired",
  invoice_already_settled: "Bill already settled",
  wrong_payer: "Wrong payer",
  wrong_token: "Wrong token",
  zero_amount: "Zero amount",
  token_invalid_signature: "The authorisation signature did not verify",
  revert_string: "The token refused the authorisation",
  panic: "Contract panic",
  reverted_without_decodable_reason: "Refused on chain",
};

export interface ClassifiedRevert {
  check: string;
  error: string | null;
  detail: string | null;
  args: string[];
}

export function classifyRevert(data: string | null | undefined): ClassifiedRevert {
  if (!data || data === "0x") {
    return { check: "reverted_without_decodable_reason", error: null, detail: null, args: [] };
  }
  if (data.startsWith("0x08c379a0")) {
    try {
      const decoded = decodeErrorResult({ abi: stringErrorAbi, data: data as Hex });
      const msg = decoded.args?.[0] || "";
      if (/invalid signature/i.test(msg)) {
        return { check: "token_invalid_signature", error: "Error(string)", detail: msg, args: [msg] };
      }
      return { check: "revert_string", error: "Error(string)", detail: msg, args: [msg] };
    } catch {
      return { check: "revert_string", error: "Error(string)", detail: null, args: [] };
    }
  }
  if (data.startsWith("0x4e487b71")) {
    return { check: "panic", error: "Panic(uint256)", detail: null, args: [] };
  }
  try {
    const decoded = decodeErrorResult({ abi: errorAbi, data: data as Hex });
    return {
      check: CHECK_NAMES[decoded.errorName] || decoded.errorName,
      error: decoded.errorName,
      detail: null,
      args: (decoded.args || []).map((a) => (typeof a === "bigint" ? a.toString() : String(a))),
    };
  } catch {
    return { check: "reverted_without_decodable_reason", error: null, detail: null, args: [] };
  }
}

export interface RawTx {
  hash: Hex;
  from: Address;
  to: Address | null;
  input: Hex;
  value: string;
  blockNumber: bigint;
}

/** Replay a transaction's exact call at a chosen block and return its revert data, or "0x" when the call succeeds in replay. */
export async function replayCall(tx: RawTx, blockNumber: bigint): Promise<string> {
  const res = await fetch(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_call",
      params: [
        {
          from: tx.from,
          to: tx.to,
          data: tx.input,
          value: "0x" + BigInt(tx.value || "0").toString(16),
          gas: "0x927c0",
        },
        "0x" + blockNumber.toString(16),
      ],
    }),
  });
  const json = (await res.json()) as { error?: { data?: unknown }; result?: string };
  if (json.error) {
    const d = json.error.data;
    if (typeof d === "string") return d;
    if (d && typeof d === "object") {
      const rec = d as Record<string, unknown>;
      if (typeof rec.data === "string") return rec.data;
      if (rec.originalError && typeof (rec.originalError as Record<string, unknown>).data === "string") {
        return (rec.originalError as Record<string, unknown>).data as string;
      }
    }
    return "0x";
  }
  return "0x";
}

export const EXECUTE_PAYMENT_SELECTOR = toFunctionSelector(
  "executePayment(uint256,address,(bytes32,address,uint256,uint256),bytes,uint256,uint256,uint8,bytes32,bytes32)",
);
export const PAY_SELECTOR = toFunctionSelector("pay((bytes32,address,uint256,uint256),bytes)");
export const PAY_WITH_AUTHORIZATION_SELECTOR = toFunctionSelector(
  "payWithAuthorization((bytes32,address,uint256,uint256),bytes,uint256,uint256,uint8,bytes32,bytes32)",
);

export function decodeExecutePayment(input: Hex): { budgetId: bigint; settle: Address; quote: { invoiceId: Hex; payer: Address; amount: bigint; expiry: bigint } } | null {
  try {
    const decoded = decodeFunctionData({ abi: agentBudgetAbi, data: input });
    if (decoded.functionName !== "executePayment") return null;
    const [budgetId, settle, q] = decoded.args;
    return { budgetId, settle, quote: { invoiceId: q.invoiceId, payer: q.payer, amount: q.amount, expiry: q.expiry } };
  } catch {
    return null;
  }
}

export function decodeSettlePay(input: Hex): { invoiceId: Hex; payer: Address; amount: bigint; expiry: bigint } | null {
  try {
    const decoded = decodeFunctionData({ abi: settleCheckoutAbi, data: input });
    if (decoded.functionName !== "pay" && decoded.functionName !== "payWithAuthorization") return null;
    const q = decoded.args[0];
    return { invoiceId: q.invoiceId, payer: q.payer, amount: q.amount, expiry: q.expiry };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// A tiny stale while revalidate cache for derived chain data. The first
// caller on a cold process pays the derivation cost; later callers get the
// cached value instantly, and once it is older than the TTL a background
// refresh runs while the stale value keeps serving. Every figure in the
// cached value still comes from chain reads; the cache only decides how
// often the reads repeat.
export interface SwrCache<T> {
  get: () => Promise<{ value: T; derivedAt: string; stale: boolean }>;
}

export function swrCache<T>(ttlMs: number, derive: () => Promise<T>): SwrCache<T> {
  let cached: { value: T; at: number } | null = null;
  let inflight: Promise<T> | null = null;
  const refresh = (): Promise<T> => {
    if (!inflight) {
      inflight = derive()
        .then((value) => {
          cached = { value, at: Date.now() };
          return value;
        })
        .finally(() => {
          inflight = null;
        });
    }
    return inflight;
  };
  return {
    get: async () => {
      if (!cached) {
        const value = await refresh();
        return { value, derivedAt: new Date(cached!.at).toISOString(), stale: false };
      }
      const stale = Date.now() - cached.at > ttlMs;
      if (stale) void refresh().catch(() => undefined);
      return { value: cached.value, derivedAt: new Date(cached.at).toISOString(), stale };
    },
  };
}
