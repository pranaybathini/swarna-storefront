import { describe, expect, it } from "vitest";
import { PAN_RE, PHONE_RE, ageOn, maskEmail, maskPan, maskPhone } from "./identity";

describe("identity", () => {
  it("validates Indian mobiles and PANs by format", () => {
    expect(PHONE_RE.test("9876543210")).toBe(true);
    expect(PHONE_RE.test("5876543210")).toBe(false);
    expect(PAN_RE.test("ABCPE1234F")).toBe(true);
    expect(PAN_RE.test("ABCXE1234F")).toBe(false); // 4th letter is the holder type
  });
  it("masks PII for staff", () => {
    expect(maskPhone("9876543210")).toBe("98•••••210");
    expect(maskPan("ABCPE1234F")).toBe("ABCPE••••F");
    expect(maskEmail("ramesh@example.com")).toBe("r•••••@example.com");
  });
  it("computes age on a date", () => {
    expect(ageOn("2008-11-28", "2026-11-27")).toBe(17);
    expect(ageOn("2008-11-28", "2026-11-28")).toBe(18);
  });
});
