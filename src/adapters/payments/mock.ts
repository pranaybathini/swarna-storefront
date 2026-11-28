/**
 * Mock payment gateway (PRD E4). Behaves like a real one in the ways that matter to the app:
 * outcomes are deterministic from the instrument, charges are idempotent on their key, and UPI
 * collect requests can stay pending and settle on a later status check.
 *
 *   UPI   success@swarna → succeeds · failure@swarna → fails · pending@swarna → pending, then succeeds
 *   Card  …0002 → declined · …0069 → pending (3-D Secure), then succeeds · any other → succeeds
 *   Bank  "FAIL" → fails · any other bank code → succeeds
 *
 * Blog post 6 swaps this for Razorpay behind the same port.
 */
import type { ChargeResult, PaymentGateway } from "@/core/ports";

export function createMockGateway(): PaymentGateway {
  const byKey = new Map<string, ChargeResult>();
  const pending = new Map<string, ChargeResult>();
  return {
    async charge({ method, instrument, idempotencyKey }) {
      // The reference carries the rail (upi_…, card_…, nb_…) so statements can name it.
      const ref = () =>
        `${method === "netbanking" ? "nb" : method}_${Math.random().toString(36).slice(2, 12)}`;
      const seen = byKey.get(idempotencyKey);
      if (seen) return seen;
      const i = instrument.trim().toLowerCase();
      let r: ChargeResult;
      if (method === "upi") {
        r = i.startsWith("failure")
          ? { status: "failed", ref: ref(), failure: "Declined in the UPI app." }
          : i.startsWith("pending")
            ? { status: "pending", ref: ref() }
            : { status: "succeeded", ref: ref() };
      } else if (method === "card") {
        r = i.endsWith("0002")
          ? {
              status: "failed",
              ref: ref(),
              failure: "Your bank declined the card. No money was taken.",
            }
          : i.endsWith("0069")
            ? { status: "pending", ref: ref() }
            : { status: "succeeded", ref: ref() };
      } else {
        r =
          i === "fail"
            ? { status: "failed", ref: ref(), failure: "The bank couldn't complete the transfer." }
            : { status: "succeeded", ref: ref() };
      }
      byKey.set(idempotencyKey, r);
      if (r.status === "pending") pending.set(r.ref, r);
      return r;
    },
    async status(r) {
      if (!pending.has(r)) return { status: "succeeded", ref: r };
      pending.delete(r);
      return { status: "succeeded", ref: r };
    },
  };
}
