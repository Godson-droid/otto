// The trial and challenge attempts feed, derived from chain on the server.
//
// Discovery and truth are kept separate, the same split verify-all.mjs
// uses with the campaign ledgers:
//   - Discovery needs an index of candidate transactions. A raw scan of
//     every block since the trial began is far too slow for a web route
//     (measured at tens of blocks per second against the public RPC from
//     this network, against a window of about one hundred thousand
//     blocks), so candidates are discovered through the chain explorer's
//     transaction index for the AgentBudget contract and the two agent
//     addresses. The explorer is used only to find hashes.
//   - Truth comes from the chain itself. Every candidate is re read over
//     the chain RPC: the transaction, its receipt, and, for a refusal, a
//     replay of its exact call against the parent block with the revert
//     decoded against the contract error ABIs. That classification is the
//     scoreboard's method (mcp/src/scoreboard.mjs) unchanged. Amounts,
//     outcomes and check names shown on the page all come from those
//     chain reads, never from the index.
//
// Refresh model: cached in memory for five minutes (ATTEMPTS_TTL_MS) with
// the same stale while revalidate behaviour as the campaign record.
import type { Address, Hex } from "viem";
import {
  AGENT_BUDGET,
  CHALLENGE_AGENT,
  CHECK_LABELS,
  EXECUTE_PAYMENT_SELECTOR,
  EXPLORER_API,
  PAY_SELECTOR,
  PAY_WITH_AUTHORIZATION_SELECTOR,
  SETTLES,
  STRANGER_SETTLES,
  TRIAL_AGENT,
  batched,
  classifyRevert,
  decodeExecutePayment,
  decodeSettlePay,
  pool,
  replayCall,
  swrCache,
  type RawTx,
} from "./chain";

export const ATTEMPTS_TTL_MS = 300_000;
/** Block where budget 14 was created; the trial and challenge window opens here. */
const FROM_BLOCK = 5235044;
const WATCHED_BUDGETS = [14n, 15n, 16n];
const DIRECT_SETTLES = new Set([...SETTLES, ...STRANGER_SETTLES].map((s) => s.toLowerCase()));

export interface Attempt {
  tx: string;
  block: number;
  at: string | null;
  group: "challenge" | "trial";
  path: "budget" | "direct";
  budgetId: number | null;
  outcome: "settled" | "refused";
  amountUnits: string | null;
  check: string | null;
  checkLabel: string | null;
  error: string | null;
  settle: string | null;
}

export interface AttemptsFeed {
  challenge: Attempt[];
  trial: Attempt[];
  totals: {
    attempts: number;
    settlements: number;
    refusals: number;
    refusalsByCheck: { check: string; label: string; count: number }[];
    keptSafeUnits: string;
    settledUnits: string;
  };
  fromBlock: number;
  toBlock: number;
}

interface ExplorerItem {
  hash: string;
  raw_input?: string;
  block_number?: number;
  timestamp?: string;
  to?: { hash?: string } | null;
  from?: { hash?: string } | null;
}

async function explorerTransactions(address: Address, maxPages: number): Promise<ExplorerItem[]> {
  const items: ExplorerItem[] = [];
  let params: Record<string, string> = { page_size: "50" };
  for (let page = 0; page < maxPages; page++) {
    const qs = new URLSearchParams(params).toString();
    const res = await fetch(`${EXPLORER_API}/api/v2/addresses/${address}/transactions?${qs}`);
    if (!res.ok) break;
    const json = (await res.json()) as { items?: ExplorerItem[]; next_page_params?: Record<string, unknown> | null };
    const pageItems = json.items || [];
    items.push(...pageItems);
    const last = pageItems[pageItems.length - 1];
    if (!last || (last.block_number !== undefined && last.block_number < FROM_BLOCK)) break;
    if (!json.next_page_params) break;
    params = { page_size: "50" };
    for (const [k, v] of Object.entries(json.next_page_params)) params[k] = String(v);
  }
  return items;
}

interface Candidate {
  hash: string;
  group: "challenge" | "trial";
  path: "budget" | "direct";
  budgetId: number | null;
  at: string | null;
}

async function discover(): Promise<Candidate[]> {
  const out = new Map<string, Candidate>();

  const budgetItems = await explorerTransactions(AGENT_BUDGET, 15);
  for (const item of budgetItems) {
    if ((item.block_number ?? 0) < FROM_BLOCK) continue;
    if (item.to?.hash?.toLowerCase() !== AGENT_BUDGET.toLowerCase()) continue;
    const input = (item.raw_input || "0x") as Hex;
    if (!input.startsWith(EXECUTE_PAYMENT_SELECTOR)) continue;
    const decoded = decodeExecutePayment(input);
    if (!decoded || !WATCHED_BUDGETS.includes(decoded.budgetId)) continue;
    out.set(item.hash.toLowerCase(), {
      hash: item.hash,
      group: decoded.budgetId === 16n ? "challenge" : "trial",
      path: "budget",
      budgetId: Number(decoded.budgetId),
      at: item.timestamp ?? null,
    });
  }

  for (const [agent, group] of [
    [TRIAL_AGENT, "trial"],
    [CHALLENGE_AGENT, "challenge"],
  ] as const) {
    const items = await explorerTransactions(agent, 6);
    for (const item of items) {
      if ((item.block_number ?? 0) < FROM_BLOCK) continue;
      if (item.from?.hash?.toLowerCase() !== agent.toLowerCase()) continue;
      const to = item.to?.hash?.toLowerCase();
      if (!to || !DIRECT_SETTLES.has(to)) continue;
      const input = (item.raw_input || "0x") as Hex;
      if (!input.startsWith(PAY_SELECTOR) && !input.startsWith(PAY_WITH_AUTHORIZATION_SELECTOR)) continue;
      const key = item.hash.toLowerCase();
      if (!out.has(key)) out.set(key, { hash: item.hash, group, path: "direct", budgetId: null, at: item.timestamp ?? null });
    }
  }

  return [...out.values()];
}

async function deriveAttempts(): Promise<AttemptsFeed> {
  const candidates = await discover();

  const txResponses = await batched(candidates, 40, (c) => ({ method: "eth_getTransactionByHash", params: [c.hash] }));
  const receiptResponses = await batched(candidates, 40, (c) => ({ method: "eth_getTransactionReceipt", params: [c.hash] }));

  const txs: (RawTx | null)[] = txResponses.map((r) => {
    const t = r.result as { hash: Hex; from: Address; to: Address | null; input: Hex; value: string; blockNumber: string } | null;
    if (!t) return null;
    return { hash: t.hash, from: t.from, to: t.to, input: t.input, value: t.value, blockNumber: BigInt(t.blockNumber) };
  });

  const attempts: Attempt[] = await pool(candidates, 6, async (c, i) => {
    const tx = txs[i];
    const receipt = receiptResponses[i].result as { status?: string; blockNumber?: string } | null;
    const base: Attempt = {
      tx: c.hash,
      block: receipt?.blockNumber ? Number(BigInt(receipt.blockNumber)) : 0,
      at: c.at,
      group: c.group,
      path: c.path,
      budgetId: c.budgetId,
      outcome: "refused",
      amountUnits: null,
      check: null,
      checkLabel: null,
      error: null,
      settle: null,
    };
    if (!tx || !receipt) return base;
    if (c.path === "budget") {
      const decoded = decodeExecutePayment(tx.input);
      if (decoded) {
        base.amountUnits = decoded.quote.amount.toString();
        base.settle = decoded.settle;
        base.budgetId = Number(decoded.budgetId);
        base.group = decoded.budgetId === 16n ? "challenge" : "trial";
      }
    } else {
      const decoded = decodeSettlePay(tx.input);
      if (decoded) base.amountUnits = decoded.amount.toString();
      base.settle = tx.to;
    }
    if (receipt.status === "0x1") {
      base.outcome = "settled";
      return base;
    }
    const data = await replayCall(tx, BigInt(receipt.blockNumber ?? "0") - 1n);
    const cls = classifyRevert(data);
    base.check = cls.check;
    base.checkLabel = CHECK_LABELS[cls.check] || cls.check;
    base.error = cls.error;
    return base;
  });

  const sorted = attempts.sort((a, b) => b.block - a.block);
  const settled = sorted.filter((a) => a.outcome === "settled");
  const refused = sorted.filter((a) => a.outcome === "refused");
  const byCheck = new Map<string, number>();
  for (const r of refused) if (r.check) byCheck.set(r.check, (byCheck.get(r.check) || 0) + 1);
  const keptSafe = refused.reduce((sum, r) => sum + BigInt(r.amountUnits || "0"), 0n);
  const settledTotal = settled.reduce((sum, r) => sum + BigInt(r.amountUnits || "0"), 0n);

  return {
    challenge: sorted.filter((a) => a.group === "challenge"),
    trial: sorted.filter((a) => a.group === "trial"),
    totals: {
      attempts: sorted.length,
      settlements: settled.length,
      refusals: refused.length,
      refusalsByCheck: [...byCheck.entries()]
        .map(([check, count]) => ({ check, label: CHECK_LABELS[check] || check, count }))
        .sort((a, b) => b.count - a.count),
      keptSafeUnits: keptSafe.toString(),
      settledUnits: settledTotal.toString(),
    },
    fromBlock: FROM_BLOCK,
    toBlock: sorted.length ? sorted[0].block : FROM_BLOCK,
  };
}

export const attemptsCache = swrCache<AttemptsFeed>(ATTEMPTS_TTL_MS, deriveAttempts);
