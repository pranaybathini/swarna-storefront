"use client";
import { useQuery, type UseQueryOptions, type UseQueryResult } from "@tanstack/react-query";
import type { ProcInput, ProcName, ProcOutput } from "@/core/api/procedures";
import { DomainException } from "@/core/domain/result";
import { call } from "./transport";

export const rpcKey = <N extends ProcName>(name: N, input: ProcInput<N>) => [name, input] as const;

export async function rpc<N extends ProcName>(
  name: N,
  input: ProcInput<N>,
): Promise<ProcOutput<N>> {
  const r = await call(name, input);
  if (!r.ok) throw new DomainException(r.error);
  return r.value;
}

const isServer = typeof window === "undefined";

/**
 * Typed query over any procedure, in either data mode.
 *
 * On the server (prerender) this returns the server-provided snapshot without touching the
 * query cache: TanStack reads the clock to judge staleness, which Cache Components forbids while
 * prerendering. `isServer` is constant per environment, so hook order never changes within a
 * render tree, and the snapshot renders the same markup the client hydrates.
 */
export function useRpc<N extends ProcName>(
  name: N,
  input: ProcInput<N>,
  opts: Omit<UseQueryOptions<ProcOutput<N>>, "queryKey" | "queryFn"> = {},
): Pick<
  UseQueryResult<ProcOutput<N>>,
  "data" | "isError" | "isPending" | "error" | "dataUpdatedAt" | "refetch"
> {
  if (isServer) {
    const data =
      typeof opts.initialData === "function"
        ? undefined
        : (opts.initialData as ProcOutput<N> | undefined);
    return {
      data,
      isError: false,
      isPending: data === undefined,
      error: null,
      dataUpdatedAt: 0,
      refetch: async () => ({}),
    } as never;
  }
  // eslint-disable-next-line react-hooks/rules-of-hooks -- see the note above: constant per environment.
  return useQuery<ProcOutput<N>>({
    queryKey: rpcKey(name, input),
    queryFn: () => rpc(name, input),
    // Server data counts as already stale, so live prices refetch right after hydration.
    ...(opts.initialData !== undefined ? { initialDataUpdatedAt: 0 } : {}),
    ...opts,
  });
}
