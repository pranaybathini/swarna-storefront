"use client";
import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import type { ProcInput, ProcName, ProcOutput } from "@/core/api/procedures";
import { DomainException } from "@/core/domain/result";
import { call } from "./transport";

export const rpcKey = <N extends ProcName>(name: N, input: ProcInput<N>) => [name, input] as const;

export async function rpc<N extends ProcName>(name: N, input: ProcInput<N>): Promise<ProcOutput<N>> {
  const r = await call(name, input);
  if (!r.ok) throw new DomainException(r.error);
  return r.value;
}

/** Typed query over any procedure, in either data mode. */
export function useRpc<N extends ProcName>(
  name: N,
  input: ProcInput<N>,
  opts: Omit<UseQueryOptions<ProcOutput<N>>, "queryKey" | "queryFn"> = {},
) {
  return useQuery<ProcOutput<N>>({ queryKey: rpcKey(name, input), queryFn: () => rpc(name, input), ...opts });
}
