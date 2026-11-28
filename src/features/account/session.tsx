"use client";
/**
 * Who is signed in, and the one sign-in dialog every surface opens (header, checkout, schemes).
 * Signing in or out invalidates every query: prices, orders and passbooks depend on the caller.
 */
import { useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { rpc, useRpc } from "@/api/hooks";
import type { Persona } from "@/core/use-cases/auth";

const noop = () => () => {};
/** False while hydrating (the server always renders as a guest), true after. */
const useHydrated = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

export function useMe() {
  const hydrated = useHydrated();
  const q = useRpc("auth.me", {}, { staleTime: 60_000 });
  // Every boundary hydrates as a guest, even if another one already fetched the session.
  return hydrated ? { user: q.data ?? null, loading: q.isPending } : { user: null, loading: true };
}

export function useSessionActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries();
  return {
    refresh,
    signOut: async () => {
      await rpc("auth.signOut", {});
      qc.clear();
      await refresh();
    },
    persona: async (p: Persona) => {
      await rpc("auth.demo", { persona: p });
      qc.clear();
      await refresh();
    },
  };
}

// The sign-in dialog's open state, shared like the bag's.
let state: { open: boolean; reason?: string | undefined } = { open: false };
const ls = new Set<() => void>();
const sub = (l: () => void) => (ls.add(l), () => ls.delete(l));
const CLOSED = { open: false } as const;
export const signIn = {
  open(reason?: string) {
    state = { open: true, reason };
    ls.forEach((l) => l());
  },
  close() {
    state = { open: false };
    ls.forEach((l) => l());
  },
};
export const useSignInState = () =>
  useSyncExternalStore(
    sub,
    () => state,
    () => CLOSED,
  );
