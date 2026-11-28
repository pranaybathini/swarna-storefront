import type { ProcInput, ProcName, ProcOutput } from "@/core/api/procedures";
import type { Result } from "@/core/domain/result";
import { isBrowserMode } from "@/lib/env";

export type Call = <N extends ProcName>(
  name: N,
  input: ProcInput<N>,
) => Promise<Result<ProcOutput<N>>>;

const http: Call = async (name, input) => {
  const res = await fetch(`/api/rpc/${name}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input ?? {}),
  });
  return res.json();
};

let local: Promise<Call> | undefined;

/**
 * The one function the UI uses to talk to the application. `isBrowserMode` is a build-time
 * constant, so only one branch survives bundling.
 */
export const call: Call = async (name, input) => {
  if (isBrowserMode) {
    local ??= import("./local-transport").then((m) => m.createLocalCall());
    return (await local)(name, input);
  }
  return http(name, input);
};
