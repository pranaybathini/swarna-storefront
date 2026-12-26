import "server-only";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

export type DB = ReturnType<typeof createDb>;

/** Hosts where the connection never leaves this machine (local Docker, test containers). */
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function createDb(url: string) {
  const pool = mysql.createPool({
    uri: url,
    connectionLimit: 10,
    timezone: "Z",
    dateStrings: false,
    // MySQL 8's password login needs TLS or the server's key. Fetching that key in the clear is
    // only safe on this machine, so a remote DATABASE_URL must use TLS.
    allowPublicKeyRetrieval: LOOPBACK.has(new URL(url).hostname),
  });
  return Object.assign(drizzle(pool, { schema, mode: "default" }), { $pool: pool });
}

const g = globalThis as unknown as { __swarnaDb?: DB };

/** One pool per process; survives Next.js dev hot reloads. */
export function getDb(): DB {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required when NEXT_PUBLIC_DATA_MODE=mysql");
  return (g.__swarnaDb ??= createDb(url));
}
