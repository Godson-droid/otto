import { attemptsCache } from "@/server/attempts";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// The trial and challenge attempts feed, derived from chain by the server
// derivation in src/server/attempts.ts and cached there for five minutes.
// See that file for how candidates are discovered and how every attempt is
// verified against the chain itself.
export async function GET() {
  try {
    const { value, derivedAt, stale } = await attemptsCache.get();
    return Response.json({ ...value, derivedAt, stale });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "derivation failed" }, { status: 502 });
  }
}
