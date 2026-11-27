/**
 * IndexedDB via Dexie (browser mode). Aggregates are stored as documents; indexes cover the
 * lookups the ports need. Bump `SCHEMA_VERSION` with a new version() block when shapes change
 * (docs/04 §6); Dexie migrates returning visitors in place.
 */
import Dexie, { type EntityTable } from "dexie";
import type { Category, Collection, Product } from "@/core/domain/catalog";
import type { OtpChallenge, Session, User } from "@/core/domain/identity";
import type { Order } from "@/core/domain/order";
import type { RateSnapshot } from "@/core/domain/rates";
import type { Enrolment, LedgerEntry, SchemePlan } from "@/core/domain/scheme";
import type { AuditEntry } from "@/core/ports";

export const SCHEMA_VERSION = 2;

export interface KV<T = unknown> {
  key: string;
  value: T;
}

export class SwarnaDB extends Dexie {
  products!: EntityTable<Product, "id">;
  categories!: EntityTable<Category, "id">;
  collections!: EntityTable<Collection, "id">;
  boards!: EntityTable<RateSnapshot, "id">;
  kv!: EntityTable<KV, "key">;
  users!: EntityTable<User, "id">;
  sessions!: EntityTable<Session, "tokenHash">;
  otps!: EntityTable<OtpChallenge, "phone">;
  orders!: EntityTable<Order, "id">;
  plans!: EntityTable<SchemePlan, "id">;
  enrolments!: EntityTable<Enrolment, "id">;
  ledger!: EntityTable<LedgerEntry, "id">;
  audit!: EntityTable<AuditEntry, "id">;

  constructor(name = "swarna") {
    super(name);
    this.version(1).stores({
      products: "id, &slug, categoryId",
      categories: "id, &slug",
      collections: "id, &slug",
      boards: "id, at",
      kv: "key",
    });
    this.version(2).stores({
      users: "id, &phone",
      sessions: "tokenHash, userId",
      otps: "phone",
      orders: "id, &idempotencyKey, userId, createdAt",
      plans: "id",
      enrolments: "id, userId, createdAt",
      ledger: "id, enrolmentId, at",
      audit: "id, at",
    });
  }
}
