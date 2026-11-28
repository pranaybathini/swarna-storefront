import { cookies } from "next/headers";
import { connection } from "next/server";
import { contextFor } from "@/core/api/context";
import { invoke, isProcName } from "@/core/api/procedures";
import { refreshLiveRates } from "@/adapters/market/live";
import { getRuntime } from "@/server/context";
import { DATA_MODE } from "@/lib/env";

const COOKIE = "swarna_session";
/** Largest request body accepted (uploaded product photos are the biggest legitimate payload). */
const MAX_BODY = 8_000_000;

/**
 * HTTP transport for the RPC procedures (mysql mode only). In browser mode the client never
 * calls this; procedures run in the visitor's browser against IndexedDB.
 *
 * The session is an opaque token in an HttpOnly, SameSite=Lax cookie (ADR-0006). Only POST is
 * accepted, with a JSON body: a cross-site form can't send that content type without a CORS
 * preflight, which, together with SameSite, closes the CSRF door for state changes.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/rpc/[proc]">) {
  await connection();
  if (DATA_MODE !== "mysql") return Response.json({ error: "RPC is disabled in browser mode" }, { status: 404 });
  if (!req.headers.get("content-type")?.startsWith("application/json")) return Response.json({ error: "Expected JSON" }, { status: 415 });
  const { proc } = await ctx.params;
  if (!isProcName(proc)) return Response.json({ error: "Unknown procedure" }, { status: 404 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return Response.json({ error: "Request too large" }, { status: 413 });
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return Response.json({ error: "Request too large" }, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return Response.json({ ok: false, error: { code: "VALIDATION", issues: ["body: invalid JSON"] } }, { status: 400 });
  }
  void refreshLiveRates(); // every visit asks for the latest market rate (throttled to once a minute)
  const jar = await cookies();
  const sink = {
    issue: (token: string, expiresAt: string) =>
      void jar.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: new Date(expiresAt) }),
    clear: () => void jar.delete(COOKIE),
  };
  const result = await invoke(await contextFor(await getRuntime(), jar.get(COOKIE)?.value, sink), proc, body);
  const status = result.ok
    ? 200
    : ({ NOT_FOUND: 404, VALIDATION: 400, UNAUTHENTICATED: 401, FORBIDDEN: 403, KYC_REQUIRED: 403 } as Record<string, number>)[result.error.code] ?? 409;
  return Response.json(result, { status, headers: { "cache-control": "no-store" } });
}
