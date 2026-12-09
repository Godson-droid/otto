import { recordCache } from "@/server/record";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// The campaign record, derived from chain by the server derivation in
// src/server/record.ts and cached there for ten minutes. See that file for
// where every figure comes from.
export async function GET() {
  try {
    const { value, derivedAt, stale } = await recordCache.get();
    return Response.json({ ...value, derivedAt, stale });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "derivation failed" }, { status: 502 });
  }
}
