"use client";

import { txUrl } from "@aevum-kit/aevum";
import { useState } from "react";
import { useToken } from "@/components/useToken";
import { Spinner, Tag } from "@/components/ui";
import { fmtAmount, shortAddress } from "@/lib/otto";

interface Scenario {
  id: string;
  title: string;
  body: string;
}

const SCENARIOS: Scenario[] = [
  {
    id: "overcap",
    title: "Over the per payment cap",
    body: "A properly signed bill for 0.15 tUSD8 against budget 16, whose per payment cap is 0.10. The signature is genuine; only the amount breaks the rule.",
  },
  {
    id: "unlisted",
    title: "Seller not on the list",
    body: "A bill from a seller who is not on budget 16's approved list, signed through that seller's own checkout. The amount is inside every cap; only the seller is wrong.",
  },
  {
    id: "replay",
    title: "Replay a settled bill",
    body: "The genuine 0.05 tUSD8 bill that an outside challenger settled against budget 16, presented again exactly as it stands. The bill is real and was paid once.",
  },
];

interface ProbeResult {
  scenario: string;
  outcome: "refused" | "would_settle";
  checkLabel: string | null;
  error: string | null;
  detail: string | null;
  args: string[];
  amountUnits: string | null;
  budgetId: number | null;
  tx: string;
  atBlock: number;
}

/**
 * Test the leash: pick a scenario and the app asks the contract itself,
 * through the read only probe behind /api/probe, what it would do with
 * that exact call right now. The answer is decoded from the contract's own
 * revert. No wallet, no signature, no transaction: the call is a reading,
 * and a reading cannot move funds.
 */
export function Probe() {
  const token = useToken();
  const [active, setActive] = useState<string | null>(null);
  const [result, setResult] = useState<ProbeResult | null>(null);
  const [failed, setFailed] = useState(false);

  const run = async (id: string) => {
    setActive(id);
    setResult(null);
    setFailed(false);
    try {
      const res = await fetch(`/api/probe?scenario=${id}`);
      if (!res.ok) throw new Error("probe failed");
      setResult((await res.json()) as ProbeResult);
    } catch {
      setFailed(true);
    } finally {
      setActive(null);
    }
  };

  const argLine = (r: ProbeResult): string | null => {
    if (r.error === "PerPaymentCapExceeded" && r.args.length >= 2) {
      return `The call offered ${fmtAmount(BigInt(r.args[0]), token.decimals)} against a cap of ${fmtAmount(BigInt(r.args[1]), token.decimals)}.`;
    }
    if (r.error === "PayeeNotAllowed" && r.args.length >= 1) {
      return `The seller on the bill is ${r.args[0]}, which is not on the budget's approved list.`;
    }
    if (r.error === "AlreadySettled") {
      return "The contract already holds a settlement for this bill, so a second one cannot land.";
    }
    if (r.detail) return r.detail;
    return null;
  };

  return (
    <section className="card stack" aria-label="Test the leash">
      <div>
        <h2 className="text-title-card">Test the leash</h2>
        <p className="card-sub">
          Pick an attack and ask the contract itself what it does with that exact call, right now. Each scenario replays
          a real recorded transaction as a reading, and the answer below is decoded from the contract's own refusal. No
          wallet is needed and nothing can move: a reading is not a transaction.
        </p>
      </div>

      <div className="grid-3">
        {SCENARIOS.map((s) => (
          <div key={s.id} className="stack-sm">
            <p className="text-label-strong">{s.title}</p>
            <p className="fine">{s.body}</p>
            <p>
              <button type="button" className="btn secondary" onClick={() => run(s.id)} disabled={active !== null}>
                {active === s.id ? (
                  <>
                    <Spinner /> Asking the contract…
                  </>
                ) : (
                  "Ask the contract"
                )}
              </button>
            </p>
          </div>
        ))}
      </div>

      {failed && <p className="empty">The probe could not reach the chain just now. Try again in a moment.</p>}

      {result && (
        <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }} aria-live="polite">
          <p className="row-between" style={{ gap: 8 }}>
            <span className="text-label-strong">
              The contract's answer{" "}
              {result.outcome === "refused" ? (
                <Tag tone="error">Refused: {result.checkLabel}</Tag>
              ) : (
                <Tag tone="warning">Would settle</Tag>
              )}
            </span>
            <span className="fine">read at block {result.atBlock.toLocaleString("en-US")}</span>
          </p>
          <p className="fine" style={{ marginTop: 6 }}>
            {result.outcome === "refused" ? (
              <>
                The check that stopped it is <strong>{result.error}</strong>
                {result.budgetId !== null ? <> on budget {result.budgetId}</> : null}. {argLine(result)}{" "}
                The recorded transaction behind this scenario is{" "}
                <a href={txUrl(result.tx)} target="_blank" rel="noreferrer" className="addr tnum">
                  {shortAddress(result.tx, 10, 8)}
                </a>
                .
              </>
            ) : (
              "The contract raised no objection to this call in the reading. Nothing was sent, so nothing settled."
            )}
          </p>
        </div>
      )}
    </section>
  );
}
