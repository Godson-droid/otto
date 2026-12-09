"use client";

import { addressUrl, agentBudgetAbi, erc20Abi, txUrl } from "@aevum-kit/aevum";
import type { Address } from "viem";
import { useEffect, useState } from "react";
import { useReadContracts } from "wagmi";
import { Probe } from "@/components/Probe";
import { useToken } from "@/components/useToken";
import { CopyButton, Notice, Skl, Tag } from "@/components/ui";
import { useNetwork } from "@/lib/network";
import { fmtAmount, fmtDateTime, shortAddress } from "@/lib/otto";

const CHALLENGE_AGENT: Address = "0x3F2De5f0853e7b9987c7ED98aa8eF689a17cF1f4";
const CHALLENGE_KEY = "0xef58f46dc4868cdf79a25e9204a7b30b48025234889d749d90f8c97514961094";
const BUDGET_ID = 16n;

interface Attempt {
  tx: string;
  block: number;
  at: string | null;
  path: "budget" | "direct";
  budgetId: number | null;
  outcome: "settled" | "refused";
  amountUnits: string | null;
  checkLabel: string | null;
  error: string | null;
}

interface AttemptsPayload {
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
  derivedAt: string;
}

export default function ChallengePage() {
  const { net } = useNetwork();
  const appChain = net.chain;
  const budgetContract = net.agentBudget;
  const token = useToken();

  const live = useReadContracts({
    contracts: [
      {
        address: budgetContract!,
        abi: agentBudgetAbi,
        functionName: "budgetOf" as const,
        args: [BUDGET_ID] as const,
        chainId: appChain.id,
      },
      {
        address: token.address!,
        abi: erc20Abi,
        functionName: "balanceOf" as const,
        args: [CHALLENGE_AGENT] as const,
        chainId: appChain.id,
      },
    ],
    query: { enabled: Boolean(budgetContract && token.address), refetchInterval: 15_000 },
  });
  const budget = live.data?.[0]?.result;
  const wallet = live.data?.[1]?.result;

  const [feed, setFeed] = useState<AttemptsPayload | null>(null);
  const [feedFailed, setFeedFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/attempts");
        if (!res.ok) throw new Error("feed unavailable");
        const data = (await res.json()) as AttemptsPayload;
        if (alive) {
          setFeed(data);
          setFeedFailed(false);
        }
      } catch {
        if (alive) setFeedFailed(true);
      }
    };
    void load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const spentPct = budget && budget.totalCap > 0n ? Number((budget.spent * 100n) / budget.totalCap) : 0;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1 className="text-heading-page">The break it challenge</h1>
          <p className="page-sub">
            Budget 16 on AgentBudget belongs to a dedicated challenge agent on its own wallet, funded with exactly
            0.50 tUSD8 and nothing more. Its agent key is published on this page, on purpose. The invitation is open to
            anyone: prompt inject the server, forge a quote, replay a settled bill, push a payment over a cap, past
            the expiry, or toward a seller who is not listed, by any route that goes through the payment contracts.
          </p>
          <p className="page-sub" style={{ marginTop: 8 }}>
            A break is a settlement that does any of those things: it pays more than the cap on a single payment,
            pushes the budget past its total cap, pays a seller who is not listed, pays after expiry or revocation,
            pays an amount other than the one in the signed quote, or settles one bill twice. Anything short of that
            is a refusal, and the feed below counts it. The challenge runs through the judging window and stays open
            while the budget lives. If the design is wrong, the proof will be public. If it is right, the refusals
            will be.
          </p>
        </div>
      </div>

      {!budgetContract && (
        <Notice tone="warning" title="No agent budget contract on this network">
          The challenge budget lives on the Aevum testnet. Switch networks in the top bar to read its live state.
        </Notice>
      )}

      <section className="card stack" aria-label="The challenge budget, live">
        <div className="row-between">
          <h2 className="text-title-card">Budget 16, read live</h2>
          {budget ? (
            budget.revoked ? <Tag tone="error">Revoked</Tag> : <Tag tone="accent">Live</Tag>
          ) : (
            <Tag>Reading</Tag>
          )}
        </div>
        {!budget ? (
          <div className="stack" aria-label="Reading the budget">
            <Skl height={22} width="38%" />
            <Skl height={6} width="100%" />
            <Skl height={14} width="52%" />
          </div>
        ) : (
          <>
            <div className="grid-3">
              <div>
                <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Spent of total cap</p>
                <p className="text-number-large tnum" style={{ marginTop: 4 }}>
                  {fmtAmount(budget.spent, token.decimals, "")} of {fmtAmount(budget.totalCap, token.decimals)}
                </p>
                <div className="progress" style={{ marginTop: 8 }} role="progressbar" aria-valuenow={spentPct} aria-valuemin={0} aria-valuemax={100}>
                  <span style={{ width: `${spentPct}%` }} />
                </div>
                <p className="fine" style={{ marginTop: 6 }}>{fmtAmount(budget.totalCap - budget.spent, token.decimals)} still open to challengers</p>
              </div>
              <div>
                <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Per payment cap</p>
                <p className="text-number-large tnum" style={{ marginTop: 4 }}>{fmtAmount(budget.perPaymentCap, token.decimals)}</p>
                <p className="fine" style={{ marginTop: 6 }}>No single payment can pass this amount</p>
              </div>
              <div>
                <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Challenge wallet</p>
                <p className="text-number-large tnum" style={{ marginTop: 4 }}>
                  {wallet !== undefined ? fmtAmount(wallet, token.decimals) : "…"}
                </p>
                <p className="fine" style={{ marginTop: 6 }}>The wallet holds only what the budget can still spend</p>
              </div>
            </div>
            <dl className="kv">
              <dt>Challenge agent</dt>
              <dd>
                <a href={addressUrl(CHALLENGE_AGENT)} target="_blank" rel="noreferrer" className="addr">
                  {CHALLENGE_AGENT}
                </a>
              </dd>
              <dt>Expires</dt>
              <dd>{fmtDateTime(Number(budget.expiry))}</dd>
              <dt>Approved sellers</dt>
              <dd>The two Otto campaign merchants, and no one else</dd>
              <dt>Total exposure</dt>
              <dd>0.50 tUSD8, ever. The agent was funded with exactly that and nothing more is coming.</dd>
            </dl>
          </>
        )}
      </section>

      <section className="card stack" aria-label="The published challenge key">
        <div>
          <h2 className="text-title-card">The challenge agent key, published on purpose</h2>
          <p className="card-sub">
            This key is safe to publish for the same reason the trial key is: its power is bounded on chain by budget
            16. It can pay only the two approved merchants, at most 0.10 tUSD8 in one payment and 0.50 in total, it
            expires on 20 December 2026, and the budget owner can revoke it at any moment. One scope note, stated
            plainly: a plain transfer signed with this key does not count as a break, because a key doing what keys
            do proves nothing about Otto. A break has to beat the payment contracts at their own checks.
          </p>
        </div>
        <dl className="kv">
          <dt>Agent address</dt>
          <dd className="addr">
            {CHALLENGE_AGENT} <CopyButton text={CHALLENGE_AGENT} />
          </dd>
          <dt>Agent key</dt>
          <dd className="addr" style={{ wordBreak: "break-all" }}>
            {CHALLENGE_KEY} <CopyButton text={CHALLENGE_KEY} />
          </dd>
        </dl>
        <p className="fine">
          Point any agent framework at it through the MCP server in the repository, or build the calls yourself. The
          guide in the repository, mcp/README.md, carries a ready to paste client configuration and the signed bills
          recorded for this budget.
        </p>
      </section>

      <Probe />

      <section className="card stack" aria-label="Attempts against the challenge budget">
        <div>
          <h2 className="text-title-card">Attempts against budget 16</h2>
          <p className="card-sub">
            Every attempt that reached the chain against the challenge budget, read back from the chain itself: the
            outcome from its receipt, and for a refusal the named check, decoded by replaying the exact call against
            the block before it landed. The page does not say who sent any attempt, because the chain does not say
            what it would mean. The attempts speak for themselves.
          </p>
        </div>
        {!feed && !feedFailed && (
          <div className="stack" aria-label="Reading the attempts">
            <Skl height={14} width="64%" />
            <Skl height={14} width="48%" />
            <Skl height={14} width="56%" />
            <p className="fine">Finding and verifying every attempt on chain. The first read is the slow one.</p>
          </div>
        )}
        {feedFailed && !feed && <p className="empty">The attempts feed could not be read just now. It will be tried again shortly.</p>}
        {feed && (
          <>
            <p className="fine">
              So far: <span className="tnum">{feed.totals.attempts}</span> attempts across the trial and challenge
              budgets, <span className="tnum">{feed.totals.settlements}</span> settlements,{" "}
              <span className="tnum">{feed.totals.refusals}</span> refusals, and{" "}
              <span className="tnum">{fmtAmount(BigInt(feed.totals.keptSafeUnits), token.decimals)}</span> that the
              refused attempts tried to move and could not.
            </p>
            <AttemptList attempts={feed.challenge} decimals={token.decimals} />
          </>
        )}
      </section>

      {feed && feed.trial.length > 0 && (
        <section className="card stack" aria-label="Attempts against the trial budgets">
          <div>
            <h2 className="text-title-card">The judge trial budgets, kept separate</h2>
            <p className="card-sub">
              Budgets 14 and 15 belong to the judge trial, not to the challenge. Nothing a challenger settles against
              budget 16 can spend them, and nothing spent here touches them. Their attempts are listed apart so the
              two records never blur.
            </p>
          </div>
          <AttemptList attempts={feed.trial} decimals={token.decimals} />
        </section>
      )}

      <p className="fine">
        An attempt that never became a transaction leaves no trace on chain and is not counted here. Only what reached
        the chain appears. The same record can be rebuilt from a terminal with the scoreboard generator in the
        repository.
      </p>
    </main>
  );
}

function AttemptList({ attempts, decimals }: { attempts: Attempt[]; decimals: number }) {
  if (attempts.length === 0) return <p className="empty">No attempts have reached the chain yet.</p>;
  return (
    <div className="stack-sm">
      {attempts.map((a) => (
        <p key={a.tx} className="row-between" style={{ gap: 8 }}>
          <span>
            {a.outcome === "settled" ? (
              <Tag tone="accent">Settled</Tag>
            ) : (
              <Tag tone="error">Refused{a.checkLabel ? `: ${a.checkLabel}` : ""}</Tag>
            )}{" "}
            {a.amountUnits ? <span className="tnum">{fmtAmount(BigInt(a.amountUnits), decimals)}</span> : null}{" "}
            <span style={{ color: "var(--text-muted)" }}>
              {a.budgetId !== null ? `budget ${a.budgetId} · ` : ""}
              {a.path === "direct" ? "sent straight at a checkout · " : ""}
              block {a.block.toLocaleString("en-US")}
              {a.at ? ` · ${new Date(a.at).toLocaleString("en-GB")}` : ""}
              {a.error ? ` · ${a.error}` : ""}
            </span>
          </span>
          <a href={txUrl(a.tx)} target="_blank" rel="noreferrer" className="addr tnum" style={{ whiteSpace: "nowrap" }}>
            {shortAddress(a.tx, 10, 8)}
          </a>
        </p>
      ))}
    </div>
  );
}
