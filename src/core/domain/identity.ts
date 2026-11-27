/**
 * Identity, roles and KYC (ADR-0006). One customer identity serves the shop and the schemes.
 * Aadhaar is deliberately absent: PAN plus a verified mobile is enough for a jewellery advance.
 */
import type { StateCode } from "./gst";

export type Role = "customer" | "staff" | "owner";

export interface Address {
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: StateCode;
  pin: string;
}

export interface Nominee {
  name: string;
  relation: string;
}

export interface Kyc {
  fullName: string;
  /** YYYY-MM-DD */
  dob: string;
  email: string;
  pan: string;
  address: Address;
  nominee: Nominee;
  submittedAt: string;
}

export interface User {
  id: string;
  /** 10-digit Indian mobile, verified by OTP. */
  phone: string;
  name?: string;
  email?: string;
  role: Role;
  createdAt: string;
  kyc?: Kyc;
  addresses: Address[];
  consents: { marketing: boolean; reminders: boolean };
}

export interface Session {
  /** SHA-256 of the opaque token; the token itself is never stored. */
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface OtpChallenge {
  phone: string;
  codeHash: string;
  sentAt: string;
  expiresAt: string;
  attempts: number;
}

/** Who is calling a use case. `null` actor = guest. */
export interface Actor {
  userId: string;
  role: Role;
}

export const PHONE_RE = /^[6-9]\d{9}$/;
export const PAN_RE = /^[A-Z]{3}[PCHFATBLJG][A-Z]\d{4}[A-Z]$/;
export const PIN_RE = /^[1-9]\d{5}$/;

export const OTP = { length: 6, ttlMs: 5 * 60_000, resendAfterMs: 30_000, maxAttempts: 5 } as const;
export const SESSION_TTL_MS = 30 * 86_400_000;

export const isStaff = (a: Actor | null): a is Actor => a?.role === "staff" || a?.role === "owner";

/** PII as staff see it (owners see it in full, and every reveal is audited). */
export const maskPhone = (p: string) => (p.length === 10 ? `${p.slice(0, 2)}${"•".repeat(5)}${p.slice(7)}` : "••••••••••");
export const maskPan = (p: string) => (p.length === 10 ? `${p.slice(0, 5)}••••${p.slice(9)}` : "••••••••••");
export const maskEmail = (e: string) => e.replace(/^(.)(.*)(@.*)$/, (_, a: string, mid: string, d: string) => `${a}${"•".repeat(Math.max(2, mid.length))}${d}`);

export function ageOn(dob: string, today: string): number {
  const [y, m, d] = dob.split("-").map(Number) as [number, number, number];
  const [ty, tm, td] = today.split("-").map(Number) as [number, number, number];
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

export const displayName = (u: Pick<User, "name" | "kyc" | "phone">) => u.kyc?.fullName ?? u.name ?? `+91 ${u.phone.slice(0, 5)} ${u.phone.slice(5)}`;
