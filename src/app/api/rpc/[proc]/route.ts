import { cookies } from "next/headers";
import { connection } from "next/server";
import { contextFor } from "@/core/api/context";
import { invoke, isProcName } from "@/core/api/procedures";
import { refreshLiveRates } from "@/adapters/market/live";
import { allow, clientKey } from "@/server/rate-limit";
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
  if (DATA_MODE !== "mysql")
    return Response.json({ error: "RPC is disabled in browser mode" }, { status: 404 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return Response.json({ error: "Expected JSON" }, { status: 415 });
  // Same-origin only: SameSite=Lax already blocks cross-site cookies; this also refuses cross-origin callers outright.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host"))
    return Response.json({ error: "Cross-origin request refused" }, { status: 403 });
  const { proc } = await ctx.params;
  if (!isProcName(proc)) return Response.json({ error: "Unknown procedure" }, { status: 404 });
  // Sign-in is the abuse target (OTP flooding, code guessing); everything else gets a generous ceiling.
  const caller = clientKey(req);
  const limited = proc.startsWith("auth.")
    ? !allow(`auth:${caller}`, 20, 60_000)
    : !allow(`rpc:${caller}`, 300, 60_000);
  if (limited)
    return Response.json(
      { error: "Too many requests" },
      { status: 429, headers: { "retry-after": "60" } },
    );
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY)
    return Response.json({ error: "Request too large" }, { status: 413 });
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY)
      return Response.json({ error: "Request too large" }, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return Response.json(
      { ok: false, error: { code: "VALIDATION", issues: ["body: invalid JSON"] } },
      { status: 400 },
    );
  }
  void refreshLiveRates(); // every visit asks for the latest market rate (throttled to once a minute)
  const jar = await cookies();
  const sink = {
    issue: (token: string, expiresAt: string) =>
      void jar.set(COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        expires: new Date(expiresAt),
      }),
    clear: () => void jar.delete(COOKIE),
  };
  const result = await invoke(
    await contextFor(await getRuntime(), jar.get(COOKIE)?.value, sink),
    proc,
    body,
  );
  const status = result.ok
    ? 200
    : ((
        {
          NOT_FOUND: 404,
          VALIDATION: 400,
          UNAUTHENTICATED: 401,
          FORBIDDEN: 403,
          KYC_REQUIRED: 403,
        } as Record<string, number>
      )[result.error.code] ?? 409);
  return Response.json(result, { status, headers: { "cache-control": "no-store" } });
}
