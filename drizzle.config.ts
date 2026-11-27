import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "mysql",
  schema: "./src/adapters/mysql/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "mysql://swarna:swarna@127.0.0.1:3307/swarna" },
  strict: true,
  verbose: true,
});
