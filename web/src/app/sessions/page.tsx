"use client";

import { getLogsChunked, payeeIdentityGateAbi, sessionKeysAbi } from "@aevum-kit/aevum";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo, useState } from "react";
import { getAbiItem, isAddress, parseUnits, type Address, type PublicClient } from "viem";
import { useAccount, useConfig, usePublicClient, useReadContract, useReadContracts } from "wagmi";
import { waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { useToken } from "@/components/useToken";
import { Notice, Skl, Tag } from "@/components/ui";
import { useNetwork } from "@/lib/network";
import { explain } from "@/lib/errors";
import { fmtAmount, fmtDateTime, invoiceLabel, shortAddress } from "@/lib/otto";

interface Session {
  id: bigint;
  owner: Address;
  sessionKey: Address;
  funder: Address;
  perPaymentCap: bigint;
  totalCap: bigint;
  spent: bigint;
  expiry: bigint;
  nonce: bigint;
  revoked: boolean;
}

type WriteState = { busy: string | null; error: string | null; done: string | null };

/** The two merchants registered in Otto's PayeeRegistry, offered as examples in the create form. */
const REGISTERED_MERCHANTS: Address[] = [
  "0x14B1aa000Fa304A8CCB1eBCEa30e7284d936E7aE",
  "0xfa4686f316171bc65FD5d86F22343A594F0d2b63",
];

export default function SessionsPage() {
  const { net } = useNetwork();
  const appChain = net.chain;
  const sessions = net.sessionKeys;
  const gate = net.payeeGate;
  const config = useConfig();
  const { address, isConnected, chainId } = useAccount();
  const onChain = isConnected && chainId === appChain.id;
  const token = useToken();
  const client = usePublicClient({ chainId: appChain.id }) as PublicClient | undefined;

  const nextId = useReadContract({
    address: sessions,
    abi: sessionKeysAbi,
    functionName: "nextSessionId",
    chainId: appChain.id,
    query: { enabled: Boolean(sessions), refetchInterval: 15_000 },
  });

  const ids = useMemo(() => {
    const n = nextId.data ?? 1n;
    const out: bigint[] = [];
    for (let i = 1n; i < n && i <= 64n; i++) out.push(i);
    return out;
  }, [nextId.data]);

  const all = useReadContracts({
    contracts: ids.map((id) => ({
      address: sessions!,
      abi: sessionKeysAbi,
      functionName: "sessionOf" as const,
      args: [id] as const,
      chainId: appChain.id,
    })),
    query: { enabled: Boolean(sessions && ids.length), refetchInterval: 15_000 },
  });

  const mine: Session[] = useMemo(() => {
    if (!address || !all.data) return [];
    const me = address.toLowerCase();
    const out: Session[] = [];
    all.data.forEach((res, i) => {
      const s = res.result as Omit<Session, "id"> | undefined;
      if (
        s &&
        (s.owner.toLowerCase() === me || s.sessionKey.toLowerCase() === me || s.funder.toLowerCase() === me)
      ) {
        out.push({ ...s, id: ids[i] });
      }
    });
    return out;
  }, [all.data, address, ids]);

  // Seller lists and payment history come from the contract's events: the
  // contract keeps no enumerable seller list, only the add and remove events.
  const events = useQuery({
    queryKey: ["session-events", appChain.id, sessions, mine.map((s) => s.id.toString()).join(",")],
    enabled: Boolean(client && sessions && mine.length),
    refetchInterval: 20_000,
    queryFn: async () => {
      const head = await client!.getBlockNumber();
      const from = net.deployBlock ?? (head > 20_000n ? head - 20_000n : 0n);
      const [added, removed, payments] = await Promise.all([
        getLogsChunked(client!, { address: sessions!, event: getAbiItem({ abi: sessionKeysAbi, name: "SellerAdded" }), fromBlock: from, toBlock: head }),
        getLogsChunked(client!, { address: sessions!, event: getAbiItem({ abi: sessionKeysAbi, name: "SellerRemoved" }), fromBlock: from, toBlock: head }),
        getLogsChunked(client!, { address: sessions!, event: getAbiItem({ abi: sessionKeysAbi, name: "SessionPayment" }), fromBlock: from, toBlock: head }),
      ]);
      const sellers = new Map<string, Set<string>>();
      const fold = (logs: { sessionId: bigint; seller: Address }[], on: boolean) => {
        for (const l of logs) {
          const key = l.sessionId.toString();
          if (!sellers.has(key)) sellers.set(key, new Set());
          const set = sellers.get(key)!;
          if (on) set.add(l.seller.toLowerCase());
          else set.delete(l.seller.toLowerCase());
        }
      };
      fold(added.map((l) => ({ sessionId: l.args.sessionId!, seller: l.args.seller! })), true);
      fold(removed.map((l) => ({ sessionId: l.args.sessionId!, seller: l.args.seller! })), false);
      const pays = payments
        .map((l) => ({
          sessionId: l.args.sessionId!,
          seller: l.args.seller!,
          amount: l.args.amount!,
          invoiceId: l.args.invoiceId!,
          tx: l.transactionHash!,
          block: l.blockNumber ?? 0n,
        }))
        .reverse();
      return { sellers, pays };
    },
  });

  const [write, setWrite] = useState<WriteState>({ busy: null, error: null, done: null });

  async function runWrite(key: string, doneMessage: string, fn: () => Promise<`0x${string}`>) {
    setWrite({ busy: key, error: null, done: null });
    try {
      const hash = await fn();
      const receipt = await waitForTransactionReceipt(config, { hash, chainId: appChain.id });
      if (receipt.status !== "success") throw new Error("The transaction did not go through on chain.");
      setWrite({ busy: null, error: null, done: doneMessage });
      nextId.refetch();
      all.refetch();
      events.refetch();
    } catch (e) {
      setWrite({ busy: null, error: explain(e), done: null });
    }
  }

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1 className="text-heading-page">Session keys</h1>
          <p className="page-sub">
            Hand a dedicated key a narrow spending scope, enforced by the contract on every payment: it can only settle Otto
            bills, only to sellers you approve who are also registered payees, only under a cap per payment and a total cap,
            and only until the session expires. The key holds no funds, and you can revoke the session at any moment.
          </p>
        </div>
      </div>

      {!sessions && (
        <Notice tone="warning" title="No session keys contract on this network yet">
          There is no SessionKeys address on {net.label}, so sessions cannot be created or read here yet.
        </Notice>
      )}
      {!isConnected && sessions && (
        <Notice tone="warning" title="Connect your wallet">
          Sessions you own, sessions your wallet keys for, and sessions your wallet funds appear here once your wallet is
          connected.
        </Notice>
      )}

      {write.error && (
        <Notice tone="error" title="That did not go through">
          {write.error}
        </Notice>
      )}
      {write.done && (
        <Notice tone="good" title="Done">
          {write.done}
        </Notice>
      )}

      {sessions && isConnected && mine.length === 0 && all.isLoading && (
        <section className="card stack" aria-label="Loading sessions">
          <Skl height={22} width="38%" />
          <Skl height={14} width="72%" />
          <Skl height={6} width="100%" />
          <Skl height={14} width="52%" />
        </section>
      )}

      {sessions && isConnected && mine.length === 0 && !all.isLoading && (
        <p className="empty card">No sessions yet. Create the first one below.</p>
      )}

      {mine.map((s) => (
        <SessionCard
          key={s.id.toString()}
          session={s}
          isOwner={Boolean(address) && s.owner.toLowerCase() === address!.toLowerCase()}
          isKey={Boolean(address) && s.sessionKey.toLowerCase() === address!.toLowerCase()}
          isFunder={Boolean(address) && s.funder.toLowerCase() === address!.toLowerCase()}
          sellers={[...(events.data?.sellers.get(s.id.toString()) ?? new Set<string>())]}
          payments={(events.data?.pays ?? []).filter((p) => p.sessionId === s.id)}
          decimals={token.decimals}
          symbol={token.symbol}
          write={write}
          onWrite={runWrite}
          sessionsAddress={sessions!}
          gate={gate}
          chainId={appChain.id}
        />
      ))}

      {sessions && onChain && (
        <CreateSession
          sessionsAddress={sessions}
          ownAddress={address}
          decimals={token.decimals}
          symbol={token.symbol}
          write={write}
          onWrite={runWrite}
        />
      )}
    </main>
  );
}

/**
 * Whether the payee identity gate currently reads this seller as a registered
 * payee. The gate fails closed, so anything but a clean true shows as not
 * registered once the read lands; a session payment to that seller would be
 * refused even if the seller is on the session's list.
 */
function GateTag({ gate, seller, chainId }: { gate: Address; seller: Address; chainId: number }) {
  const read = useReadContract({
    address: gate,
    abi: payeeIdentityGateAbi,
    functionName: "isRegistered",
    args: [seller],
    chainId,
    query: { refetchInterval: 30_000 },
  });
  if (read.data === undefined) return <span className="fine">Checking the payee gate…</span>;
  return read.data ? <Tag tone="accent">Registered payee</Tag> : <Tag tone="warning">Not registered</Tag>;
}

function SessionCard({
  session: s,
  isOwner,
  isKey,
  isFunder,
  sellers,
  payments,
  decimals,
  symbol,
  write,
  onWrite,
  sessionsAddress,
  gate,
  chainId,
}: {
  session: Session;
  isOwner: boolean;
  isKey: boolean;
  isFunder: boolean;
  sellers: string[];
  payments: { seller: Address; amount: bigint; invoiceId: `0x${string}`; tx: `0x${string}`; block: bigint }[];
  decimals: number;
  symbol: string;
  write: WriteState;
  onWrite: (key: string, done: string, fn: () => Promise<`0x${string}`>) => Promise<void>;
  sessionsAddress: Address;
  gate?: Address;
  chainId: number;
}) {
  const config = useConfig();
  const [newSeller, setNewSeller] = useState("");
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const now = Math.floor(Date.now() / 1000);
  const expired = Number(s.expiry) <= now;
  const remaining = s.totalCap - s.spent;
  const pct = s.totalCap > 0n ? Number((s.spent * 100n) / s.totalCap) : 0;
  const key = (action: string) => `${s.id}:${action}`;
  const status = s.revoked ? (
    <Tag tone="error">Revoked</Tag>
  ) : expired ? (
    <Tag tone="error">Expired</Tag>
  ) : (
    <Tag tone="accent">Active</Tag>
  );

  return (
    <section className="card stack" aria-label={`Session ${s.id.toString()}`}>
      <div className="row-between">
        <h2 className="text-title-card">Session {s.id.toString()}</h2>
        {status}
      </div>

      <div className="grid-3">
        <div>
          <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Spent of total cap</p>
          <p className="text-number-large tnum" style={{ marginTop: 4 }}>
            {fmtAmount(s.spent, decimals, "")} of {fmtAmount(s.totalCap, decimals)}
          </p>
          <div className="progress" style={{ marginTop: 8 }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${pct}%` }} />
          </div>
          <p className="fine" style={{ marginTop: 6 }}>{fmtAmount(remaining, decimals)} left</p>
        </div>
        <div>
          <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Per payment cap</p>
          <p className="text-number-large tnum" style={{ marginTop: 4 }}>{fmtAmount(s.perPaymentCap, decimals)}</p>
          <p className="fine" style={{ marginTop: 6 }}>No single payment can pass this amount</p>
        </div>
        <div>
          <p className="text-label-strong" style={{ color: "var(--text-muted)" }}>Ends</p>
          <p className="text-number-large" style={{ marginTop: 4 }}>{fmtDateTime(Number(s.expiry))}</p>
          <p className="fine" style={{ marginTop: 6 }}>After this time nothing can be paid</p>
        </div>
      </div>

      <dl className="kv">
        <dt>Owner</dt>
        <dd className="addr">{s.owner}{isOwner ? " (you)" : ""}</dd>
        <dt>Session key</dt>
        <dd className="addr">{s.sessionKey}{isKey ? " (you)" : ""}</dd>
        <dt>Funder</dt>
        <dd className="addr">{s.funder}{isFunder ? " (you)" : ""}</dd>
        <dt>Payments made</dt>
        <dd className="tnum">{s.nonce.toString()}</dd>
      </dl>

      <div>
        <p className="text-label-strong" style={{ color: "var(--text-muted)", marginBottom: 8 }}>Who the key may pay</p>
        {sellers.length === 0 ? (
          <p className="fine">No sellers yet. The key cannot pay anyone until at least one seller is on this list.</p>
        ) : (
          <div className="stack-sm">
            {sellers.map((p) => (
              <div key={p} className="row-between" style={{ gap: 8 }}>
                <span className="cluster" style={{ gap: 8 }}>
                  <span className="addr tnum">{p}</span>
                  {gate && <GateTag gate={gate} seller={p as Address} chainId={chainId} />}
                </span>
                {isOwner && !s.revoked && (
                  <button
                    type="button"
                    className="btn ghost sm"
                    disabled={write.busy !== null}
                    onClick={() =>
                      onWrite(key("remove"), `Removed ${shortAddress(p)} from session ${s.id.toString()}.`, () =>
                        writeContract(config, {
                          address: sessionsAddress,
                          abi: sessionKeysAbi,
                          functionName: "removeSeller",
                          args: [s.id, p as Address],
                          chainId,
                        }),
                      )
                    }
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <p className="fine" style={{ marginTop: 8 }}>
          A seller must be on this list and read as a registered payee in the identity gate. If either check fails, the
          payment is refused and nothing moves.
        </p>
        {isOwner && !s.revoked && (
          <div className="cluster" style={{ marginTop: 12 }}>
            <input
              className="input"
              style={{ flex: "1 1 280px", height: "var(--sizing-control)" }}
              placeholder="Add a seller address, 0x…"
              value={newSeller}
              onChange={(e) => setNewSeller(e.target.value)}
              spellCheck={false}
              aria-label="New seller address"
            />
            <button
              type="button"
              className="btn secondary"
              disabled={!isAddress(newSeller.trim()) || write.busy !== null}
              onClick={() =>
                onWrite(key("add"), `Added ${shortAddress(newSeller.trim())} to session ${s.id.toString()}.`, () =>
                  writeContract(config, {
                    address: sessionsAddress,
                    abi: sessionKeysAbi,
                    functionName: "addSeller",
                    args: [s.id, newSeller.trim() as Address],
                    chainId,
                  }),
                ).then(() => setNewSeller(""))
              }
            >
              {write.busy === key("add") ? "Adding…" : "Add seller"}
            </button>
          </div>
        )}
      </div>

      <div>
        <p className="text-label-strong" style={{ color: "var(--text-muted)", marginBottom: 8 }}>What the key has paid</p>
        {payments.length === 0 ? (
          <p className="fine">No payments under this session yet. Each payment the key makes is recorded here and on chain.</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Paid to</th>
                  <th className="right">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={`${p.tx}-${p.invoiceId}`}>
                    <td className="cell-main">{invoiceLabel(p.invoiceId)}</td>
                    <td className="tnum">{shortAddress(p.seller)}</td>
                    <td className="right text-number-table">{fmtAmount(p.amount, decimals, symbol)}</td>
                    <td className="right">
                      <Link href={`/receipts/${p.invoiceId}?tx=${p.tx}&chain=${chainId}`}>Receipt</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isOwner && !s.revoked && (
        <div className="row-between" style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 16 }}>
          <p className="fine" style={{ maxWidth: "52ch" }}>
            Revoking stops this session at once and for good. The key keeps nothing and can pay nothing more under it.
          </p>
          {confirmRevoke ? (
            <span className="cluster">
              <button
                type="button"
                className="btn danger"
                disabled={write.busy !== null}
                onClick={() =>
                  onWrite(key("revoke"), `Session ${s.id.toString()} is revoked. The key can no longer pay under it.`, () =>
                    writeContract(config, {
                      address: sessionsAddress,
                      abi: sessionKeysAbi,
                      functionName: "revokeSession",
                      args: [s.id],
                      chainId,
                    }),
                  ).then(() => setConfirmRevoke(false))
                }
              >
                {write.busy === key("revoke") ? "Revoking…" : "Yes, revoke it"}
              </button>
              <button type="button" className="btn ghost" onClick={() => setConfirmRevoke(false)}>
                Keep it
              </button>
            </span>
          ) : (
            <button type="button" className="btn secondary" onClick={() => setConfirmRevoke(true)}>
              Revoke session
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function CreateSession({
  sessionsAddress,
  ownAddress,
  decimals,
  symbol,
  write,
  onWrite,
}: {
  sessionsAddress: Address;
  ownAddress?: Address;
  decimals: number;
  symbol: string;
  write: WriteState;
  onWrite: (key: string, done: string, fn: () => Promise<`0x${string}`>) => Promise<void>;
}) {
  const config = useConfig();
  const { chainId } = useAccount();
  const [sessionKey, setSessionKey] = useState("");
  const [funderInput, setFunderInput] = useState("");
  const [total, setTotal] = useState("");
  const [perPayment, setPerPayment] = useState("");
  const [days, setDays] = useState("7");
  const [sellers, setSellers] = useState("");

  const funder = (funderInput.trim() || ownAddress || "") as Address;
  const amountOk = (v: string) => /^\d+(\.\d{1,6})?$/.test(v.trim()) && Number(v) > 0;
  const sellerList = sellers.split(/[\s,]+/).map((p) => p.trim()).filter(Boolean);
  const sellersOk = sellerList.length > 0 && sellerList.every((p) => isAddress(p));
  const capsOk = amountOk(total) && amountOk(perPayment) && Number(perPayment) <= Number(total);
  const canCreate =
    isAddress(sessionKey.trim()) && isAddress(funder) && capsOk && sellersOk && write.busy === null;

  return (
    <section className="card stack" aria-label="Create a session">
      <div>
        <h2 className="text-title-card">Create a session</h2>
        <p className="card-sub">
          The key can only pay signed Otto bills from the sellers you list, and only while every limit holds. The key itself
          holds no money: payments are pulled from the funder, under the allowance the funder grants this contract.
        </p>
      </div>
      <div className="grid-2">
        <div className="field">
          <label htmlFor="session-key">Session key address</label>
          <input id="session-key" className="input" placeholder="0x…" value={sessionKey} onChange={(e) => setSessionKey(e.target.value)} spellCheck={false} />
          <span className="hint">
            A dedicated keypair you create for this session alone. It can only sign payments inside this session&apos;s
            limits. Enter its address here, never a private key, and never a key you use for anything else.
          </span>
        </div>
        <div className="field">
          <label htmlFor="funder">Funder wallet address</label>
          <input
            id="funder"
            className="input"
            placeholder="0x…"
            value={funderInput || ownAddress || ""}
            onChange={(e) => setFunderInput(e.target.value)}
            spellCheck={false}
          />
          <span className="hint">
            The wallet whose {symbol} funds the payments, under the allowance it grants the SessionKeys contract. Your own
            wallet by default.
          </span>
        </div>
        <div className="field">
          <label htmlFor="sellers">Sellers the key may pay</label>
          <input id="sellers" className="input" placeholder="Seller addresses, separated by commas" value={sellers} onChange={(e) => setSellers(e.target.value)} spellCheck={false} />
          <span className="hint">
            The merchants of the Otto checkouts the key will pay through. A seller must also be a registered payee in the
            identity gate, or the payment fails closed. Registered examples: {REGISTERED_MERCHANTS[0]} and{" "}
            {REGISTERED_MERCHANTS[1]}. You can change this list later.
          </span>
          {sellers && !sellersOk && <span className="hint" style={{ color: "var(--semantic-negative)" }}>Every seller must be a complete wallet address.</span>}
        </div>
        <div className="field">
          <label htmlFor="total">Total session cap in {symbol}</label>
          <input id="total" className="input tnum" inputMode="decimal" placeholder="50.00" value={total} onChange={(e) => setTotal(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="per">Cap per payment in {symbol}</label>
          <input id="per" className="input tnum" inputMode="decimal" placeholder="10.00" value={perPayment} onChange={(e) => setPerPayment(e.target.value)} />
          {total && perPayment && Number(perPayment) > Number(total) && (
            <span className="hint" style={{ color: "var(--semantic-negative)" }}>The per payment cap cannot be higher than the total cap.</span>
          )}
        </div>
        <div className="field">
          <label htmlFor="days">Runs for how many days</label>
          <input id="days" className="input tnum" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} />
          <span className="hint">After this the session ends on its own. You can still revoke it sooner at any time.</span>
        </div>
      </div>
      <div>
        <button
          type="button"
          className="btn lg"
          disabled={!canCreate}
          onClick={() =>
            onWrite(
              "create",
              "Session created. The key can now pay within its limits, once the funder has granted the SessionKeys contract an allowance.",
              () =>
                writeContract(config, {
                  address: sessionsAddress,
                  abi: sessionKeysAbi,
                  functionName: "createSession",
                  args: [
                    sessionKey.trim() as Address,
                    funder,
                    parseUnits(perPayment.trim() as `${number}`, decimals),
                    parseUnits(total.trim() as `${number}`, decimals),
                    BigInt(Math.floor(Date.now() / 1000) + Math.max(1, Number(days) || 1) * 86_400),
                    sellerList as Address[],
                  ],
                  chainId,
                }),
            )
          }
        >
          {write.busy === "create" ? "Creating…" : "Create session"}
        </button>
      </div>
      <p className="fine" style={{ marginTop: -8 }}>
        Creating a session moves no money. It only records the scope on chain. The funder&apos;s {symbol} moves only under
        the allowance the funder grants, and only inside this session&apos;s limits.
      </p>
    </section>
  );
}
