// The campaign record, derived from chain on the server.
//
// Where each figure comes from:
//   - The index in campaign-index.json holds only public pointers (invoice
//     ids, transaction hashes, block numbers) taken from the two December
//     campaign ledgers. It is an index, not a source of figures, and it
//     plays the same role the ledgers play for verify-all.mjs.
//   - Settlements: every indexed invoice is re read from its SettleCheckout
//     contract with settlementOf, and isSettled is checked at the exact
//     amount the chain reports. Only entries the chain confirms are
//     counted, and the gross is the sum of the amounts the chain reports.
//   - Refusals: every indexed transaction is re read three ways. Its
//     receipt must read reverted. Its exact call is replayed with eth_call
//     against the block before it landed, and the revert is decoded against
//     the contract error ABIs, which is what names the class. That is the
//     scoreboard's classification method, applied to the campaign index.
//   - Budgets 14, 15 and 16 and the two agent wallets are plain contract
//     reads, taken in the same pass.
//
// Refresh model: the derivation is cached in memory for ten minutes
// (RECORD_TTL_MS). Inside that window callers are served the cached
// derivation; past it, the next caller still gets the cached value while a
// fresh derivation runs behind it. A cold derivation re reads all 2,147
// settlements and 224 refusals and takes on the order of a minute or two
// against the public RPC; the cache exists so that cost is paid rarely and
// never by a page load after the first.
import { agentBudgetAbi, erc20Abi, settleCheckoutAbi } from "@aevum-kit/aevum";
import type { Address, Hex } from "viem";
import index from "./campaign-index.json";
import {
  AGENT_BUDGET,
  CHALLENGE_AGENT,
  CHECK_LABELS,
  SETTLES,
  TRIAL_AGENT,
  TUSD8,
  PAY_WITH_AUTHORIZATION_SELECTOR,
  batched,
  classifyRevert,
  decodeExecutePayment,
  decodeSettlePay,
  pool,
  pub,
  replayCall,
  swrCache,
  type RawTx,
} from "./chain";

export const RECORD_TTL_MS = 600_000;

interface IndexSettle {
  i: string;
  s: number;
  b: number;
  t: string;
}
interface IndexRefusal {
  t: string;
  s: number;
  i: string;
  b: number;
}

const SETTLE_ENTRIES = index.settlements as IndexSettle[];
const REFUSAL_ENTRIES = index.refusals as IndexRefusal[];
const ZERO = "0x0000000000000000000000000000000000000000";

export interface RefusalClass {
  check: string;
  label: string;
  error: string | null;
  count: number;
}

export interface ActivityEntry {
  kind: "settled" | "refused";
  tx: string;
  block: number;
  amountUnits: string | null;
  path: string | null;
  check: string | null;
  checkLabel: string | null;
  error: string | null;
}

export interface BudgetState {
  budgetId: number;
  owner: string;
  agent: string;
  totalCapUnits: string;
  perPaymentCapUnits: string;
  spentUnits: string;
  remainingUnits: string;
  expiry: number;
  revoked: boolean;
}

export interface CampaignRecord {
  settlements: number;
  settlementsVerified: number;
  grossUnits: string;
  refusals: number;
  refusalsVerified: number;
  refusalClasses: RefusalClass[];
  budgets: BudgetState[];
  trialWalletUnits: string;
  challengeWalletUnits: string;
  activity: ActivityEntry[];
  headBlock: number;
}

async function readBudget(id: bigint): Promise<BudgetState> {
  const b = await pub.readContract({ address: AGENT_BUDGET, abi: agentBudgetAbi, functionName: "budgetOf", args: [id] });
  return {
    budgetId: Number(id),
    owner: b.owner,
    agent: b.agent,
    totalCapUnits: b.totalCap.toString(),
    perPaymentCapUnits: b.perPaymentCap.toString(),
    spentUnits: b.spent.toString(),
    remainingUnits: (b.totalCap - b.spent).toString(),
    expiry: Number(b.expiry),
    revoked: b.revoked,
  };
}

async function deriveRecord(): Promise<CampaignRecord> {
  const headBlock = Number(await pub.getBlockNumber());

  // Settlements, pass one: settlementOf for every indexed invoice.
  const settleCalls = SETTLE_ENTRIES.map((e) => ({
    address: SETTLES[e.s],
    abi: settleCheckoutAbi,
    functionName: "settlementOf" as const,
    args: [e.i as Hex] as const,
  }));
  const settleResults = await pool(
    Array.from({ length: Math.ceil(settleCalls.length / 200) }, (_, c) => settleCalls.slice(c * 200, c * 200 + 200)),
    3,
    (chunk) => pub.multicall({ contracts: chunk as never, allowFailure: true }),
  ).then((parts) => parts.flat());

  const settleReads = SETTLE_ENTRIES.map((e, i) => {
    const r = settleResults[i] as { status: string; result?: { payer?: Address; amount?: bigint } } | undefined;
    // The SettleCheckout ABI names the settlement tuple's fields, so viem
    // returns an object; fall back to positional reads for safety.
    const res = r?.result as ({ payer?: Address; amount?: bigint } & { [k: number]: unknown }) | undefined;
    if (!r || r.status !== "success" || !res) return { entry: e, payer: ZERO as Address, amount: 0n };
    const payer = (res.payer ?? (res[0] as Address | undefined) ?? ZERO) as Address;
    const amount = res.amount ?? (res[1] as bigint | undefined) ?? 0n;
    return { entry: e, payer, amount };
  });

  // Settlements, pass two: isSettled at the exact amount the chain reported.
  const settledCalls = settleReads.map((s) => ({
    address: SETTLES[s.entry.s],
    abi: settleCheckoutAbi,
    functionName: "isSettled" as const,
    args: [s.entry.i as Hex, s.amount] as const,
  }));
  const settledResults = await pool(
    Array.from({ length: Math.ceil(settledCalls.length / 200) }, (_, c) => settledCalls.slice(c * 200, c * 200 + 200)),
    3,
    (chunk) => pub.multicall({ contracts: chunk as never, allowFailure: true }),
  ).then((parts) => parts.flat());

  let settlementsVerified = 0;
  let gross = 0n;
  const verifiedSettles = settleReads.filter((s, i) => {
    const r = settledResults[i] as { status: string; result?: boolean };
    const ok = s.amount > 0n && s.payer !== ZERO && r?.status === "success" && r.result === true;
    if (ok) {
      settlementsVerified += 1;
      gross += s.amount;
    }
    return ok;
  });

  // Refusals: receipt, transaction, then a replay at the parent block.
  const receipts = await batched(REFUSAL_ENTRIES, 40, (e) => ({ method: "eth_getTransactionReceipt", params: [e.t] }));
  const txResponses = await batched(REFUSAL_ENTRIES, 40, (e) => ({ method: "eth_getTransactionByHash", params: [e.t] }));
  const txs: (RawTx | null)[] = txResponses.map((r) => {
    const t = r.result as { hash: Hex; from: Address; to: Address | null; input: Hex; value: string; blockNumber: string } | null;
    if (!t) return null;
    return { hash: t.hash, from: t.from, to: t.to, input: t.input, value: t.value, blockNumber: BigInt(t.blockNumber) };
  });
  const replayData = await pool(REFUSAL_ENTRIES, 6, async (e, i) => {
    const tx = txs[i];
    const receipt = receipts[i].result as { status?: string; blockNumber?: string } | null;
    if (!tx || !receipt || receipt.status !== "0x0") return null;
    return replayCall(tx, BigInt(receipt.blockNumber ?? e.b) - 1n);
  });

  const classByCheck = new Map<string, RefusalClass>();
  let refusalsVerified = 0;
  const refusalReads = REFUSAL_ENTRIES.map((e, i) => {
    const receipt = receipts[i].result as { status?: string } | null;
    const data = replayData[i];
    const cls = data ? classifyRevert(data) : null;
    const verified = Boolean(receipt && receipt.status === "0x0" && cls && cls.check !== "reverted_without_decodable_reason");
    if (verified && cls) {
      refusalsVerified += 1;
      const existing = classByCheck.get(cls.check);
      if (existing) existing.count += 1;
      else classByCheck.set(cls.check, { check: cls.check, label: CHECK_LABELS[cls.check] || cls.check, error: cls.error, count: 1 });
    }
    const tx = txs[i];
    let amount: bigint | null = null;
    if (tx) {
      const exec = decodeExecutePayment(tx.input);
      if (exec) amount = exec.quote.amount;
      else amount = decodeSettlePay(tx.input)?.amount ?? null;
    }
    return { entry: e, verified, cls, amount };
  });
  const refusalClasses = [...classByCheck.values()].sort((a, b) => b.count - a.count || a.check.localeCompare(b.check));

  // Recent activity: the newest verified settlements and refusals, merged.
  // The campaign's final on chain actions were a run of replay refusals, so
  // the two kinds are drawn in balanced numbers before merging; the merged
  // list is then in true block order.
  const latestSettles = [...verifiedSettles].sort((a, b) => b.entry.b - a.entry.b).slice(0, 8);
  const settleTxs = await batched(latestSettles, 40, (s) => ({ method: "eth_getTransactionByHash", params: [s.entry.t] }));
  const settleActivity: ActivityEntry[] = latestSettles.map((s, i) => {
    const t = settleTxs[i].result as { to?: string; input?: string } | null;
    let path: string | null = null;
    if (t?.to && t?.input) {
      if (t.to.toLowerCase() === AGENT_BUDGET.toLowerCase()) {
        path = "agent budget";
      } else if (decodeSettlePay(t.input as Hex)) {
        path = t.input.slice(0, 10) === PAY_WITH_AUTHORIZATION_SELECTOR ? "gasless authorisation" : "wallet";
      }
    }
    return {
      kind: "settled",
      tx: s.entry.t,
      block: s.entry.b,
      amountUnits: s.amount.toString(),
      path,
      check: null,
      checkLabel: null,
      error: null,
    };
  });
  const refusalActivity: ActivityEntry[] = refusalReads
    .filter((r) => r.verified)
    .sort((a, b) => b.entry.b - a.entry.b)
    .slice(0, 8)
    .map((r) => ({
      kind: "refused",
      tx: r.entry.t,
      block: r.entry.b,
      amountUnits: r.amount !== null ? r.amount.toString() : null,
      path: null,
      check: r.cls?.check ?? null,
      checkLabel: r.cls ? CHECK_LABELS[r.cls.check] || r.cls.check : null,
      error: r.cls?.error ?? null,
    }));
  const activity = [...settleActivity, ...refusalActivity].sort((a, b) => b.block - a.block).slice(0, 10);

  const budgets = await Promise.all([readBudget(14n), readBudget(15n), readBudget(16n)]);
  const [trialWalletUnits, challengeWalletUnits] = await Promise.all([
    pub.readContract({ address: TUSD8, abi: erc20Abi, functionName: "balanceOf", args: [TRIAL_AGENT] }),
    pub.readContract({ address: TUSD8, abi: erc20Abi, functionName: "balanceOf", args: [CHALLENGE_AGENT] }),
  ]);

  return {
    settlements: SETTLE_ENTRIES.length,
    settlementsVerified,
    grossUnits: gross.toString(),
    refusals: REFUSAL_ENTRIES.length,
    refusalsVerified,
    refusalClasses,
    budgets,
    trialWalletUnits: trialWalletUnits.toString(),
    challengeWalletUnits: challengeWalletUnits.toString(),
    activity,
    headBlock,
  };
}

export const recordCache = swrCache<CampaignRecord>(RECORD_TTL_MS, deriveRecord);
