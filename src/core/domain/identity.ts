/**
 * Identity, roles and KYC (ADR-0006). One customer identity serves the shop and the schemes.
 * Aadhaar is deliberately absent: PAN plus a verified mobile is enough for a jewellery advance.
 */
import type { StateCode } from "./gst";

/** staff = sales staff at the counter; manager = store manager; owner = admin (ADR-0006). */
export type Role = "customer" | "staff" | "manager" | "owner";
export type StaffRole = Exclude<Role, "customer">;

export const ROLE_LABEL: Record<Role, string> = { customer: "Customer", staff: "Sales staff", manager: "Store manager", owner: "Admin" };

/** Everything a staff member can do, granted by role. Use cases check these, never the UI alone. */
export type Permission =
  | "orders.view"
  | "orders.advance"
  | "orders.refund"
  | "customers.view"
  | "pii.reveal"
  | "products.view"
  | "products.edit"
  | "inventory.adjust"
  | "rates.publish"
  | "schemes.view"
  | "schemes.plans"
  | "payments.view"
  | "reports.view"
  | "audit.view"
  | "settings.edit";

const SALES: Permission[] = ["orders.view", "orders.advance", "customers.view", "products.view", "schemes.view", "payments.view"];
const MANAGER: Permission[] = [...SALES, "orders.refund", "products.edit", "inventory.adjust", "rates.publish", "schemes.plans", "reports.view"];
const OWNER: Permission[] = [...MANAGER, "pii.reveal", "audit.view", "settings.edit"];
export const GRANTS: Record<StaffRole, readonly Permission[]> = { staff: SALES, manager: MANAGER, owner: OWNER };

export const can = (role: Role | undefined | null, p: Permission): boolean => !!role && role !== "customer" && GRANTS[role].includes(p);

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

export const isStaff = (a: Actor | null): a is Actor => !!a && a.role !== "customer";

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
