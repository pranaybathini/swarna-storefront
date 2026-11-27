import { connection } from "next/server";
import { invoke, isProcName } from "@/core/api/procedures";
import { getServerCtx } from "@/server/context";
import { DATA_MODE } from "@/lib/env";

/**
 * HTTP transport for the RPC procedures (mysql mode only). In browser mode the client never
 * calls this; procedures run in the visitor's browser against IndexedDB.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/rpc/[proc]">) {
  await connection();
  if (DATA_MODE !== "mysql") return Response.json({ error: "RPC is disabled in browser mode" }, { status: 404 });
  const { proc } = await ctx.params;
  if (!isProcName(proc)) return Response.json({ error: "Unknown procedure" }, { status: 404 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: { code: "VALIDATION", issues: ["body: invalid JSON"] } }, { status: 400 });
  }
  const result = await invoke(await getServerCtx(), proc, body);
  const status = result.ok ? 200 : result.error.code === "NOT_FOUND" ? 404 : result.error.code === "VALIDATION" ? 400 : 409;
  return Response.json(result, { status, headers: { "cache-control": "no-store" } });
}
