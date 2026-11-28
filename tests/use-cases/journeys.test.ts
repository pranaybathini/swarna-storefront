/** End-to-end journeys through the RPC map, as a browser or the HTTP route would drive them. */
import { describe, expect, it } from "vitest";
import { passbook } from "@/core/domain/scheme";
import { rupees } from "@/core/domain/units";
import { client, makeRuntime } from "../support/ctx";

const ship = {
  name: "Asha K",
  phone: "9811122233",
  line1: "1 MG Road",
  city: "Pune",
  state: "27",
  pin: "411001",
};
const contact = { name: "Asha K", phone: "9811122233", email: "asha@example.com" };
const key = () => `k-${Math.random().toString(36).slice(2)}-${Date.now()}`;

describe("sign-in by OTP", () => {
  it("creates an account on first verification and keeps the session", async () => {
    const { rt, codes, now } = await makeRuntime();
    const c = client(rt, now);
    expect((await c.call("auth.requestOtp", { phone: "9811122233" })).ok).toBe(true);
    const bad = await c.call("auth.verifyOtp", {
      phone: "9811122233",
      code: codes[0] === "000000" ? "111111" : "000000",
    });
    expect(bad.ok).toBe(false);
    const good = await c.call("auth.verifyOtp", { phone: "9811122233", code: codes[0]! });
    expect(good.ok && good.value.isNew).toBe(true);
    expect(c.signedIn()).toBe(true);
    const me = await c.call("auth.me", {});
    expect(me.ok && me.value?.phone).toBe("9811122233");
    // the code is single-use
    expect((await c.call("auth.verifyOtp", { phone: "9811122233", code: codes[0]! })).ok).toBe(
      false,
    );
    await c.call("auth.signOut", {});
    expect(c.signedIn()).toBe(false);
  });

  it("throttles resends and locks after too many wrong codes", async () => {
    const { rt, now } = await makeRuntime();
    const c = client(rt, now);
    await c.call("auth.requestOtp", { phone: "9811122244" });
    const again = await c.call("auth.requestOtp", { phone: "9811122244" });
    expect(!again.ok && again.error.code).toBe("CONFLICT");
    for (let i = 0; i < 5; i++)
      await c.call("auth.verifyOtp", { phone: "9811122244", code: "999999" });
    const locked = await c.call("auth.verifyOtp", { phone: "9811122244", code: "999999" });
    expect(!locked.ok && locked.error.code).toBe("CONFLICT");
  });
});

describe("checkout", () => {
  it("lets a guest buy, pays by UPI, numbers the invoice and takes the stock", async () => {
    const { rt, now } = await makeRuntime();
    const c = client(rt, now);
    const lines = [{ productId: "om-pendant", variantId: "om-pendant-1", qty: 1 }];
    const pv = await c.call("checkout.preview", { lines, shipState: "27" });
    if (!pv.ok) throw new Error(JSON.stringify(pv.error));
    expect(pv.value.interState).toBe(true);
    const stockBefore = (await rt.repos.catalog.productById("om-pendant"))!.variants[0]!.stock;
    const placed = await c.call("checkout.place", {
      lines,
      shipState: "27",
      contact,
      shipTo: ship,
      idempotencyKey: key(),
      expectedTotal: pv.value.total,
    });
    if (!placed.ok) throw new Error(JSON.stringify(placed.error));
    expect(placed.value.status).toBe("pending_payment");
    const paid = await c.call("checkout.pay", {
      orderId: placed.value.id,
      method: "upi",
      instrument: "success@swarna",
    });
    expect(paid.ok && paid.value.status).toBe("paid");
    expect(paid.ok && paid.value.invoiceNumber).toMatch(/^SW\/\d\d-\d\d\/\d{6}$/);
    expect((await rt.repos.catalog.productById("om-pendant"))!.variants[0]!.stock).toBe(
      stockBefore - 1,
    );
  });

  it("is idempotent on the client key", async () => {
    const { rt, now } = await makeRuntime();
    const c = client(rt, now);
    const lines = [{ productId: "om-pendant", variantId: "om-pendant-1", qty: 1 }];
    const pv = await c.call("checkout.preview", { lines, shipState: "27" });
    const k = key();
    const input = {
      lines,
      shipState: "27",
      contact,
      shipTo: ship,
      idempotencyKey: k,
      expectedTotal: pv.ok ? pv.value.total : 0,
    };
    const a = await c.call("checkout.place", input);
    const b = await c.call("checkout.place", input);
    expect(a.ok && b.ok && a.value.id === b.value.id).toBe(true);
  });

  it("stops when the price moved, and honours a fresh quote", async () => {
    const { rt, now } = await makeRuntime();
    const c = client(rt, now);
    const lines = [{ productId: "om-pendant", variantId: "om-pendant-1", qty: 1 }];
    const pv = await c.call("checkout.preview", { lines, shipState: "36" });
    if (!pv.ok) throw new Error();
    const moved = await c.call("checkout.place", {
      lines,
      shipState: "36",
      contact,
      shipTo: { ...ship, state: "36" },
      idempotencyKey: key(),
      expectedTotal: pv.value.total + 100,
    });
    expect(!moved.ok && moved.error.code).toBe("PRICE_CHANGED");

    // A quote from 10 minutes ago is still honoured (TTL 15): it re-prices on its own snapshot.
    const earlier = client(rt, new Date(now.getTime() - 10 * 60_000));
    const old = await earlier.call("pricing.quote", {
      productId: "om-pendant",
      variantId: "om-pendant-1",
    });
    if (!old.ok) throw new Error();
    const held = await c.call("checkout.preview", {
      lines: [{ ...lines[0]!, quoteId: old.value.id }],
      shipState: "36",
    });
    expect(held.ok && held.value.lines[0]!.locked).toBe(
      old.value.breakup.rateSnapshotId !== pv.value.lines[0]!.quoteId.split("_")[1],
    );
    expect(held.ok && held.value.total).toBe(old.value.breakup.total);
  });

  it("requires PAN at ₹2 lakh and above, and refuses an unknown variant", async () => {
    const { rt, now } = await makeRuntime();
    const c = client(rt, now);
    const lines = [
      { productId: "utsav-kundan-choker", variantId: "utsav-kundan-choker-1", qty: 1 },
    ];
    const pv = await c.call("checkout.preview", { lines, shipState: "36" });
    if (!pv.ok) throw new Error(JSON.stringify(pv.error));
    expect(pv.value.panRequired).toBe(pv.value.total >= rupees(200_000));
    if (pv.value.panRequired) {
      const r = await c.call("checkout.place", {
        lines,
        shipState: "36",
        contact,
        shipTo: { ...ship, state: "36" },
        idempotencyKey: key(),
        expectedTotal: pv.value.total,
      });
      expect(!r.ok && r.error.code).toBe("PAN_REQUIRED");
    }
    const nf = await c.call("checkout.preview", {
      lines: [{ productId: "om-pendant", variantId: "x", qty: 1 }],
    });
    expect(!nf.ok && nf.error.code).toBe("NOT_FOUND");
  });

  it("handles a declined card, then a retry that succeeds", async () => {
    const { rt, now } = await makeRuntime();
    const c = client(rt, now);
    const lines = [{ productId: "om-pendant", variantId: "om-pendant-1", qty: 1 }];
    const pv = await c.call("checkout.preview", { lines, shipState: "27" });
    const placed = await c.call("checkout.place", {
      lines,
      shipState: "27",
      contact,
      shipTo: ship,
      idempotencyKey: key(),
      expectedTotal: pv.ok ? pv.value.total : 0,
    });
    if (!placed.ok) throw new Error();
    const declined = await c.call("checkout.pay", {
      orderId: placed.value.id,
      method: "card",
      instrument: "4111 0000 0000 0002",
    });
    expect(declined.ok && declined.value.status).toBe("payment_failed");
    const ok = await c.call("checkout.pay", {
      orderId: placed.value.id,
      method: "card",
      instrument: "4111 1111 1111 1111",
    });
    expect(ok.ok && ok.value.status).toBe("paid");
  });
});

describe("schemes", () => {
  it("needs KYC to enrol, then converts a weight plan instalment at today's rate", async () => {
    const { rt, codes, now } = await makeRuntime();
    const c = client(rt, now);
    await c.call("auth.requestOtp", { phone: "9811122255" });
    await c.call("auth.verifyOtp", { phone: "9811122255", code: codes.at(-1)! });
    const pay = { method: "upi" as const, instrument: "success@swarna" };
    const noKyc = await c.call("schemes.enrol", {
      planId: "swarna-tola",
      amount: 5000,
      tenure: 10,
      pay,
    });
    expect(!noKyc.ok && noKyc.error.code).toBe("KYC_REQUIRED");
    const kyc = await c.call("account.kyc", {
      fullName: "Asha Kulkarni",
      dob: "1991-02-03",
      email: "asha@example.com",
      pan: "abcpk1234f",
      address: ship,
      nominee: { name: "Ravi", relation: "Brother" },
    });
    expect(kyc.ok && kyc.value.kyc?.pan).toBe("ABCPK1234F");
    const e = await c.call("schemes.enrol", {
      planId: "swarna-tola",
      amount: 5000,
      tenure: 10,
      pay,
    });
    if (!e.ok) throw new Error(JSON.stringify(e.error));
    expect(e.value.passbook.paidCount).toBe(1);
    expect(e.value.passbook.mg).toBeGreaterThan(300);
    const twice = await c.call("schemes.pay", {
      enrolmentId: e.value.enrolment.id,
      amount: 5000,
      pay,
    });
    expect(twice.ok).toBe(true); // month 2 opens within 31 days
  });

  it("redeems Pranay's matured value plan at checkout with making waived", async () => {
    const { rt, now } = await makeRuntime();
    const c = client(rt, now);
    await c.call("auth.demo", { persona: "member" });
    const mine = await c.call("schemes.mine", {});
    if (!mine.ok) throw new Error();
    const nidhi = mine.value.find((s) => s.enrolment.planId === "swarna-nidhi")!;
    expect(nidhi.passbook.phase).toBe("redeemable");
    expect(nidhi.passbook.cash).toBe(rupees(45_000));
    const lines = [
      { productId: "rekha-everyday-hoops", variantId: "rekha-everyday-hoops-1", qty: 1 },
    ];
    const plain = await c.call("checkout.preview", { lines, shipState: "36" });
    const pv = await c.call("checkout.preview", {
      lines,
      shipState: "36",
      enrolmentId: nidhi.enrolment.id,
    });
    if (!pv.ok || !plain.ok) throw new Error(JSON.stringify(pv));
    expect(pv.value.scheme!.waiver).toBeGreaterThan(0);
    expect(pv.value.total).toBeLessThan(plain.value.total);
    expect(pv.value.lines[0]!.breakup.discounts[0]!.component).toBe("making");
    const placed = await c.call("checkout.place", {
      lines,
      shipState: "36",
      enrolmentId: nidhi.enrolment.id,
      contact: { ...contact, phone: "9876500002" },
      shipTo: { ...ship, state: "36", pin: "500034", city: "Hyderabad" },
      idempotencyKey: key(),
      expectedTotal: pv.value.total,
    });
    if (!placed.ok) throw new Error(JSON.stringify(placed.error));
    const order =
      placed.value.totals.payable === 0
        ? placed.value
        : (
              await c.call("checkout.pay", {
                orderId: placed.value.id,
                method: "upi",
                instrument: "success@swarna",
              })
            ).ok
          ? (await rt.repos.orders.byId(placed.value.id))!
          : placed.value;
    expect(order.status).toBe("paid");
    const entries = await rt.repos.schemes.entries([nidhi.enrolment.id]);
    expect(entries.some((x) => x.kind === "redemption")).toBe(true);
    const after = passbook(
      (await rt.repos.schemes.enrolment(nidhi.enrolment.id))!,
      entries,
      "2026-11-27",
    );
    expect(after.cash).toBe(rupees(45_000) - Math.min(rupees(45_000), pv.value.total));
  });

  it("credits the weight plan's 11th instalment once, at the maturity date's rate", async () => {
    const { rt, now } = await makeRuntime();
    const c = client(rt, now);
    await c.call("auth.demo", { persona: "member" });
    const before = await c.call("schemes.mine", {});
    const tola = before.ok ? before.value.find((s) => s.enrolment.planId === "swarna-tola")! : null;
    // pay months 8–10 a month apart, then travel past maturity
    for (const m of [0, 1, 2]) {
      const later = client(rt, new Date(now.getTime() + (3 + m * 30) * 86_400_000));
      await later.call("auth.demo", { persona: "member" });
      const r = await later.call("schemes.pay", {
        enrolmentId: tola!.enrolment.id,
        amount: 10_000,
        pay: { method: "upi", instrument: "success@swarna" },
      });
      expect(r.ok).toBe(true);
    }
    const matured = client(rt, new Date(now.getTime() + 100 * 86_400_000));
    await matured.call("auth.demo", { persona: "member" });
    await matured.call("schemes.get", { id: tola!.enrolment.id });
    await matured.call("schemes.get", { id: tola!.enrolment.id });
    const entries = await rt.repos.schemes.entries([tola!.enrolment.id]);
    expect(entries.filter((x) => x.kind === "bonus")).toHaveLength(1);
    expect(entries.find((x) => x.kind === "bonus")!.at.slice(0, 10)).toBe(
      passbook(tola!.enrolment, entries, "2027-03-01").maturityDate,
    );
  });
});

describe("roles", () => {
  it("keeps admin procedures to staff, and PII reveals to the owner (audited)", async () => {
    const { rt, now } = await makeRuntime();
    const guest = client(rt, now);
    expect((await guest.call("admin.orders", {})).ok).toBe(false);
    const member = client(rt, now);
    await member.call("auth.demo", { persona: "member" });
    const denied = await member.call("admin.schemes", {});
    expect(!denied.ok && denied.error.code).toBe("FORBIDDEN");
    const staff = client(rt, now);
    await staff.call("auth.demo", { persona: "staff" });
    const customers = await staff.call("admin.customers", {});
    expect(customers.ok && customers.value.find((x) => x.id === "u_ramesh")!.phone).toBe(
      "98•••••002",
    );
    expect((await staff.call("admin.reveal", { userId: "u_ramesh", field: "pan" })).ok).toBe(false);
    const owner = client(rt, now);
    await owner.call("auth.demo", { persona: "owner" });
    const pan = await owner.call("admin.reveal", { userId: "u_ramesh", field: "pan" });
    expect(pan.ok && pan.value.value).toBe("ABHPR4821K");
    const log = await owner.call("admin.audit", {});
    expect(log.ok && log.value[0]!.action).toBe("pii.reveal");
    const overview = await staff.call("admin.schemes", {});
    expect(overview.ok && overview.value.liability.total).toBeGreaterThan(0);
  });
});
