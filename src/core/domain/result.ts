/** Expected failures are values, not exceptions (docs/04 §3). */
export type Result<T, E = DomainError> = { ok: true; value: T } | { ok: false; error: E };
export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export type DomainError =
  | { code: "NOT_FOUND"; entity: string; id: string }
  | { code: "VALIDATION"; issues: string[] }
  | { code: "QUOTE_EXPIRED"; quoteId: string }
  | { code: "PRICE_CHANGED"; quoteId: string; from: number; to: number }
  | { code: "OUT_OF_STOCK"; variantId: string }
  | { code: "PAN_REQUIRED"; threshold: number }
  | { code: "CASH_LIMIT"; limit: number }
  | { code: "FORBIDDEN"; reason: string }
  | { code: "UNAUTHENTICATED" }
  | { code: "KYC_REQUIRED" }
  | { code: "CONFLICT"; reason: string };

export class DomainException extends Error {
  constructor(readonly error: DomainError) {
    super(error.code);
    this.name = "DomainException";
  }
}

/** Unwrap at boundaries where an error must become a thrown exception (e.g. inside React Query). */
export function unwrap<T>(r: Result<T>): T {
  if (r.ok) return r.value;
  throw new DomainException(r.error);
}
