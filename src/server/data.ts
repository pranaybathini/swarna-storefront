import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { contextFor } from "@/core/api/context";
import { invoke, type ProcInput, type ProcName, type ProcOutput } from "@/core/api/procedures";
import type { Result } from "@/core/domain/result";
import { isBrowserMode } from "@/lib/env";
import { getRuntime } from "./context";

const BUILD_LIFETIME = { stale: 300, revalidate: 31_536_000, expire: 63_072_000 };

/**
 * Cached server reads for first paint, always as a guest (no cookies inside a cache scope).
 * Prices move with rates, so the lifetime is short; the client re-fetches live data through
 * the same procedures right after hydration.
 *
 * Browser mode keeps the HTML from the last build: the host's cache is read-only (Cloudflare
 * static assets), and the visitor's browser re-prices everything on load anyway.
 */
export async function serverCall<N extends ProcName>(
  name: N,
  input: ProcInput<N>,
): Promise<Result<ProcOutput<N>>> {
  "use cache";
  if (isBrowserMode) cacheLife(BUILD_LIFETIME);
  else cacheLife("minutes");
  cacheTag("catalog", `rpc:${name}`);
  return invoke(await contextFor(await getRuntime(), null), name, input);
}
