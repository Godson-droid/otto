import { PROBE_SCENARIOS, runProbe } from "@/server/probe";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// The no wallet probe. A scenario names a real recorded transaction; the
// server replays its exact call with eth_call against the latest block and
// returns the contract's own answer, decoded. Read only: eth_call cannot
// move funds, and no key is involved. See src/server/probe.ts.
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("scenario") || "";
  if (!PROBE_SCENARIOS.some((s) => s.id === id)) {
    return Response.json({ error: "unknown scenario" }, { status: 400 });
  }
  try {
    const result = await runProbe(id);
    if (!result) return Response.json({ error: "recorded transaction not found on chain" }, { status: 502 });
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "probe failed" }, { status: 502 });
  }
}
