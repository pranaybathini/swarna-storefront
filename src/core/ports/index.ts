/**
 * Ports (ADR-0001). The core depends on these interfaces only; adapters live in src/adapters.
 * Every repository is implemented three times — memory, browser (IndexedDB), mysql — and all
 * three must pass tests/contract.
 */
import type { Category, Collection, Product } from "../domain/catalog";
import type { Actor, OtpChallenge, Session, User } from "../domain/identity";
import type { Metal } from "../domain/metal";
import type { Order, PayMethod } from "../domain/order";
import type { RatePoint, RateSnapshot } from "../domain/rates";
import type { Enrolment, LedgerEntry, SchemePlan } from "../domain/scheme";
import type { StoreSettings } from "../domain/settings";
import type { Paise } from "../domain/units";

export interface CatalogRepo {
  categories(): Promise<Category[]>;
  collections(): Promise<Collection[]>;
  /**
   * All products. The catalogue of a jeweller is small (hundreds to low thousands of designs),
   * so faceting and price filtering happen in the use-case on top of this list — prices depend
   * on live rates and cannot be indexed in the database anyway.
   */
  products(): Promise<Product[]>;
  productBySlug(slug: string): Promise<Product | null>;
  productById(id: string): Promise<Product | null>;
  saveProduct(p: Product): Promise<void>;
  saveCategory(c: Category): Promise<void>;
  saveCollection(c: Collection): Promise<void>;
}

export interface RateRepo {
  /** Admin-published board rates, newest first, bounded by `limit`. */
  boards(limit: number): Promise<RateSnapshot[]>;
  publish(s: RateSnapshot): Promise<void>;
  /** Withdraw a scheduled board before it takes effect. */
  remove(id: string): Promise<void>;
}

export interface SettingsRepo {
  get(): Promise<StoreSettings | null>;
  save(s: StoreSettings): Promise<void>;
}

export interface UserRepo {
  byId(id: string): Promise<User | null>;
  byPhone(phone: string): Promise<User | null>;
  save(u: User): Promise<void>;
  list(): Promise<User[]>;
  remove(id: string): Promise<void>;
}

export interface SessionRepo {
  create(s: Session): Promise<void>;
  get(tokenHash: string): Promise<Session | null>;
  revoke(tokenHash: string): Promise<void>;
  revokeAll(userId: string): Promise<void>;
}

export interface OtpRepo {
  put(c: OtpChallenge): Promise<void>;
  get(phone: string): Promise<OtpChallenge | null>;
  remove(phone: string): Promise<void>;
}

export interface OrderRepo {
  save(o: Order): Promise<void>;
  byId(id: string): Promise<Order | null>;
  byIdempotencyKey(key: string): Promise<Order | null>;
  byUser(userId: string): Promise<Order[]>;
  list(): Promise<Order[]>;
}

export interface SchemeRepo {
  plans(): Promise<SchemePlan[]>;
  savePlan(p: SchemePlan): Promise<void>;
  enrolments(filter?: { userId?: string }): Promise<Enrolment[]>;
  enrolment(id: string): Promise<Enrolment | null>;
  saveEnrolment(e: Enrolment): Promise<void>;
  /** Ledger entries for the given enrolments (all when omitted), oldest first. */
  entries(enrolmentIds?: string[]): Promise<LedgerEntry[]>;
  /** Append-only: entries are never updated or deleted. Duplicate ids are ignored. */
  append(e: LedgerEntry): Promise<void>;
}

export interface AuditEntry {
  id: string;
  at: string;
  actorId: string;
  action: string;
  subject: string;
  detail?: string;
}

export interface AuditRepo {
  append(e: AuditEntry): Promise<void>;
  list(limit: number): Promise<AuditEntry[]>;
}

export interface CounterRepo {
  /** Next value of a named sequence (1, 2, 3…), atomically. */
  next(name: string): Promise<number>;
}

export interface Repos {
  catalog: CatalogRepo;
  rates: RateRepo;
  settings: SettingsRepo;
  users: UserRepo;
  sessions: SessionRepo;
  otps: OtpRepo;
  orders: OrderRepo;
  schemes: SchemeRepo;
  audit: AuditRepo;
  counters: CounterRepo;
}

/** Source of market rates (simulated in the demo; a live feed in server mode). */
export interface MarketFeed {
  snapshot(at: Date): RateSnapshot;
  history(metal: Metal, from: string, to: string): RatePoint[];
}

export interface Clock {
  now(): Date;
}

/** Sends one-time codes. The demo shows the code on screen (`devCode`); production sends SMS. */
export interface Notifier {
  sendOtp(phone: string, code: string): Promise<{ devCode?: string }>;
}

export interface ChargeRequest {
  amount: Paise;
  method: Exclude<PayMethod, "scheme">;
  /** UPI id, last 4 of the card, or bank code: enough for the mock to pick an outcome. */
  instrument: string;
  idempotencyKey: string;
}
export interface ChargeResult {
  status: "succeeded" | "failed" | "pending";
  ref: string;
  failure?: string;
}

/** PRD E4: a mock in this project; Razorpay is the blog's worked example. */
export interface PaymentGateway {
  charge(req: ChargeRequest): Promise<ChargeResult>;
  /** Re-check a pending charge. */
  status(ref: string): Promise<ChargeResult>;
}

export interface Ctx {
  repos: Repos;
  market: MarketFeed;
  clock: Clock;
  /** The signed-in caller, or null for a guest. Authorisation happens in use cases. */
  actor: Actor | null;
  /** Hash of the caller's session token, so sign-out can revoke it. */
  sessionHash?: string;
  notifier: Notifier;
  payments: PaymentGateway;
  /** Demo affordances (persona sign-in, time travel). Off in production deployments. */
  demo: boolean;
  /**
   * Where a new session token goes. Supplied by the transport (an HttpOnly cookie on the
   * server, local storage in the browser), so tokens never appear in procedure results.
   */
  session?: SessionSink;
}

export interface SessionSink {
  issue(token: string, expiresAt: string): void;
  clear(): void;
}
