import { describe, expect, it } from "vitest";
import { innerDiameterMm, nearestSize } from "./sizing";

describe("sizing", () => {
  it("maps Indian ring sizes to inside diameter", () => {
    expect(innerDiameterMm("ring", "1")).toBe(13);
    expect(innerDiameterMm("ring", "12")).toBe(16.5);
    expect(innerDiameterMm("ring", "20")).toBe(19);
  });
  it("reads bangle sizes as inches and sixteenths", () => {
    expect(innerDiameterMm("bangle", "2.4")).toBe(57.2);
    expect(innerDiameterMm("bangle", "2.6")).toBe(60.3);
    expect(innerDiameterMm("bangle", "2.10")).toBe(66.7);
  });
  it("rejects sizes it can't read", () => {
    expect(innerDiameterMm("ring", "XL")).toBeNull();
    expect(innerDiameterMm("bangle", "2.16")).toBeNull();
    expect(innerDiameterMm("bangle", "18 in")).toBeNull();
  });
  it("finds the nearest stocked size", () => {
    expect(nearestSize("ring", ["10", "12", "14"], 16.8)).toBe("12");
    expect(nearestSize("bangle", ["2.4", "2.6", "2.8"], 61)).toBe("2.6");
    expect(nearestSize("bangle", ["2.4", "2.6", "2.8"], 62)).toBe("2.8");
  });
});
