"use client";

import { txUrl } from "@aevum-kit/aevum";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useToken } from "@/components/useToken";
import { CountUp, Skl, Tag } from "@/components/ui";
import { fmtAmount, fmtDateTime, shortAddress } from "@/lib/otto";

interface RecordPayload {
  settlements: number;
  settlementsVerified: number;
  grossUnits: string;
  refusals: number;
  refusalsVerified: number;
  refusalClasses: { check: string; label: string; error: string | null; count: number }[];
  budgets: {
    budgetId: number;
    totalCapUnits: string;
    perPaymentCapUnits: string;
    spentUnits: string;
    remainingUnits: string;
    expiry: number;
    revoked: boolean;
  }[];
  activity: {
    kind: "settled" | "refused";
    tx: string;
    block: number;
    amountUnits: string | null;
    path: string | null;
    checkLabel: string | null;
    error: string | null;
  }[];
  derivedAt: string;
}

/**
 * The live record: Otto's campaign totals, refusal classes, the challenge
 * budget's state and the latest activity, all read from chain by the
 * server derivation behind /api/record. Nothing on this section is typed
 * in by hand; the figures arrive from the chain reads described in
 * src/server/record.ts. No wallet is needed to see any of it.
 */
export function LiveRecord() {
  const token = useToken();
  const [record, setRecord] = useState<RecordPayload | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const res = await fetch("/api/record");
        if (!res.ok) throw new Error("record unavailable");
        const data = (await res.json()) as RecordPayload;
        if (live) {
          setRecord(data);
          setFailed(false);
        }
      } catch {
        if (live) setFailed(true);
      }
    };
    void load();
    const t = setInterval(load, 60_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);

  const budget16 = record?.budgets.find((b) => b.budgetId === 16);
  const maxClass = record ? Math.max(1, ...record.refusalClasses.map((c) => c.count)) : 1;

  return (
    <section className="card stack" aria-label="The live record">
      <div className="card-head">
        <div>
          <h2 className="text-title-card">The live record</h2>
          <p className="card-sub">
            Otto's whole December record, read from the chain itself. The totals below are counted from the contracts'
            own settlement records and from replays of the refused transactions, not copied from any report. A first
            read can take a little while; after that it refreshes on its own.
          </p>
        </div>
        <Link className="btn secondary" href="/challenge">The open challenge</Link>
      </div>

      {!record && !failed && (
        <div className="stack" aria-label="Reading the record from chain">
          <Skl height={40} width="46%" />
          <Skl height={14} width="72%" />
          <Skl height={6} width="100%" />
          <Skl height={14} width="58%" />
          <p className="fine">Reading two campaigns of settlements and refusals back from the chain. This first read is the slow one.</p>
        </div>
      )}
      {failed && !record && (
        <p className="empty">The record could not be read just now. The chain reads behind this section will be tried again shortly.</p>
      )}

      {record && (
        <>
          <div className="grid-3">
            <div>
              <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Settlements, verified on chain</p>
              <p className="stat-value tnum" style={{ marginTop: 8 }}>{record.settlementsVerified.toLocaleString("en-US")}</p>
              <p className="fine" style={{ marginTop: 4 }}>Across the two December campaigns and every payment path</p>
            </div>
            <div>
              <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Gross volume settled</p>
              <p className="stat-value tnum" style={{ marginTop: 8 }}>
                <CountUp base={BigInt(record.grossUnits)} decimals={token.decimals} />
              </p>
              <p className="fine" style={{ marginTop: 4 }}>{token.symbol}, summed from the amounts the contracts recorded</p>
            </div>
            <div>
              <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Attempts refused</p>
              <p className="stat-value tnum" style={{ marginTop: 8 }}>{record.refusalsVerified.toLocaleString("en-US")}</p>
              <p className="fine" style={{ marginTop: 4 }}>Every one reverted on chain and settled nothing</p>
            </div>
          </div>

          <div>
            <p className="text-label-strong" style={{ color: "var(--text-muted)", marginBottom: 8 }}>
              Refusals by the check that stopped them
            </p>
            <div className="stack-sm">
              {record.refusalClasses.map((c) => (
                <div key={c.check}>
                  <p className="row-between fine" style={{ gap: 8 }}>
                    <span>
                      {c.label}
                      {c.error ? <span style={{ color: "var(--text-muted)" }}> · {c.error}</span> : null}
                    </span>
                    <span className="tnum">{c.count}</span>
                  </p>
                  <div className="progress" role="progressbar" aria-valuenow={c.count} aria-valuemin={0} aria-valuemax={maxClass}>
                    <span style={{ width: `${Math.max(3, (c.count / maxClass) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {budget16 && (
            <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
              <p className="row-between" style={{ gap: 8 }}>
                <span className="text-label-strong">
                  Budget 16, the open challenge {budget16.revoked ? <Tag tone="error">Revoked</Tag> : <Tag tone="accent">Live</Tag>}
                </span>
                <Link href="/challenge">Try to break it</Link>
              </p>
              <p className="fine" style={{ marginTop: 6 }}>
                Spent <span className="tnum">{fmtAmount(BigInt(budget16.spentUnits), token.decimals)}</span> of{" "}
                <span className="tnum">{fmtAmount(BigInt(budget16.totalCapUnits), token.decimals)}</span>, with{" "}
                <span className="tnum">{fmtAmount(BigInt(budget16.remainingUnits), token.decimals)}</span> still open to
                challengers. Per payment cap <span className="tnum">{fmtAmount(BigInt(budget16.perPaymentCapUnits), token.decimals)}</span>.
                Open until {fmtDateTime(budget16.expiry)}.
              </p>
            </div>
          )}

          {record.activity.length > 0 && (
            <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 12 }}>
              <p className="text-label-strong" style={{ color: "var(--text-muted)", marginBottom: 8 }}>Latest activity on the record</p>
              <div className="stack-sm">
                {record.activity.map((a) => (
                  <p key={a.tx} className="row-between" style={{ gap: 8 }}>
                    <span>
                      {a.kind === "settled" ? (
                        <Tag tone="accent">Settled</Tag>
                      ) : (
                        <Tag tone="error">Refused</Tag>
                      )}{" "}
                      {a.amountUnits ? <span className="tnum">{fmtAmount(BigInt(a.amountUnits), token.decimals)}</span> : null}{" "}
                      <span style={{ color: "var(--text-muted)" }}>
                        {a.kind === "settled" ? `via ${a.path || "the contract"}` : a.checkLabel || "refused on chain"}
                        {" · block "}
                        {a.block.toLocaleString("en-US")}
                      </span>
                    </span>
                    <a href={txUrl(a.tx)} target="_blank" rel="noreferrer" className="addr tnum" style={{ whiteSpace: "nowrap" }}>
                      {shortAddress(a.tx, 10, 8)}
                    </a>
                  </p>
                ))}
              </div>
            </div>
          )}

          <p className="fine">
            Read from chain state at {new Date(record.derivedAt).toLocaleTimeString("en-GB")}. One command re verifies
            the same record from a terminal: node verify-all.mjs in the repository.
          </p>
        </>
      )}
    </section>
  );
}
