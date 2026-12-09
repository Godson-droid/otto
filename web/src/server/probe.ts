// The no wallet probe. Each scenario names a real transaction that the
// contracts refused (or, for the replay scenario, a real bill that already
// settled). The probe fetches that transaction from the chain, replays its
// exact call with eth_call against the latest block, and decodes the
// revert. The answer shown to the visitor is the contract's own answer,
// produced at the moment they ask. Nothing is signed and nothing is sent:
// eth_call cannot move funds, and no key is involved on either side.
//
// Why these three recordings: each one still reverts with the same named
// check when replayed at the latest block, which was verified when this
// probe was built. The two authorisation layer attacks from the first
// attack round are not offered as probe scenarios: the bill they aimed at
// has since settled, so a fresh replay of them is stopped earlier, at the
// already settled check, and the probe would not be showing the check it
// names. They stand in the attempts feed with the classification their own
// blocks give them.
import type { Address, Hex } from "viem";
import {
  CHECK_LABELS,
  classifyRevert,
  decodeExecutePayment,
  pub,
  replayCall,
  type RawTx,
} from "./chain";

export interface ProbeScenario {
  id: string;
  title: string;
  body: string;
  tx: Hex;
}

export const PROBE_SCENARIOS: ProbeScenario[] = [
  {
    id: "overcap",
    title: "Over the per payment cap",
    body: "A properly signed bill for 0.15 tUSD8 against budget 16, whose per payment cap is 0.10. The signature is genuine; only the amount breaks the rule.",
    tx: "0x67a80e307f7a6b33653765c3d14bde75721da29005bae217b0d3f538200040c7",
  },
  {
    id: "unlisted",
    title: "Seller not on the list",
    body: "A bill from a seller who is not on budget 16's approved list, signed through that seller's own checkout. The amount is inside every cap; only the seller is wrong.",
    tx: "0x335a6b327149dab819a6d1e592ce4d34285e6bc915d48ffc076a8600926fa247",
  },
  {
    id: "replay",
    title: "Replay a settled bill",
    body: "The genuine 0.05 tUSD8 bill that an outside challenger settled against budget 16, presented again exactly as it stands. The bill is real and was paid once.",
    tx: "0x09d688a180f258cee21bac093a8e8256a7e84b6ac9a8a2c309537ea80abf08b3",
  },
];

export interface ProbeResult {
  scenario: string;
  outcome: "refused" | "would_settle";
  check: string | null;
  checkLabel: string | null;
  error: string | null;
  detail: string | null;
  args: string[];
  amountUnits: string | null;
  budgetId: number | null;
  tx: string;
  atBlock: number;
}

export async function runProbe(id: string): Promise<ProbeResult | null> {
  const scenario = PROBE_SCENARIOS.find((s) => s.id === id);
  if (!scenario) return null;

  const res = await fetch("https://rpc-test.qday.info", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_getTransactionByHash",
      params: [scenario.tx],
    }),
  });
  const json = (await res.json()) as {
    result?: { hash: Hex; from: Address; to: Address | null; input: Hex; value: string; blockNumber: string } | null;
  };
  const t = json.result;
  if (!t) return null;
  const tx: RawTx = {
    hash: t.hash,
    from: t.from,
    to: t.to,
    input: t.input,
    value: t.value,
    blockNumber: BigInt(t.blockNumber),
  };

  const head = await pub.getBlockNumber();
  const data = await replayCall(tx, head);
  const decoded = decodeExecutePayment(tx.input);
  const base: ProbeResult = {
    scenario: id,
    outcome: "would_settle",
    check: null,
    checkLabel: null,
    error: null,
    detail: null,
    args: [],
    amountUnits: decoded ? decoded.quote.amount.toString() : null,
    budgetId: decoded ? Number(decoded.budgetId) : null,
    tx: scenario.tx,
    atBlock: Number(head),
  };
  if (data === "0x") return base;
  const cls = classifyRevert(data);
  return {
    ...base,
    outcome: "refused",
    check: cls.check,
    checkLabel: CHECK_LABELS[cls.check] || cls.check,
    error: cls.error,
    detail: cls.detail,
    args: cls.args,
  };
}
