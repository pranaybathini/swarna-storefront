import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { invoke, type ProcInput, type ProcName, type ProcOutput } from "@/core/api/procedures";
import type { Result } from "@/core/domain/result";
import { getServerCtx } from "./context";

/**
 * Cached server reads for first paint. Prices inside move with rates, so the lifetime is short;
 * the client re-fetches live data through the same procedures immediately after hydration.
 */
export async function serverCall<N extends ProcName>(name: N, input: ProcInput<N>): Promise<Result<ProcOutput<N>>> {
  "use cache";
  cacheLife("minutes");
  cacheTag("catalog", `rpc:${name}`);
  return invoke(await getServerCtx(), name, input);
}
