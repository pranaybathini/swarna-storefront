import "dotenv/config";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { createDb } from "../src/adapters/mysql/client";

const url = process.env.DATABASE_URL ?? "mysql://swarna:swarna@127.0.0.1:3307/swarna";
const db = createDb(url);
await migrate(db, { migrationsFolder: "./drizzle" });
console.log("migrations applied");
await db.$pool.end();
