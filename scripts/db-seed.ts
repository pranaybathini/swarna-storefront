import "dotenv/config";
import { createDb } from "../src/adapters/mysql/client";
import { createMysqlRepos } from "../src/adapters/mysql";
import { seedRepos } from "../src/adapters/seed";

const url = process.env.DATABASE_URL ?? "mysql://swarna:swarna@127.0.0.1:3307/swarna";
const db = createDb(url);
const { products } = await seedRepos(createMysqlRepos(db));
console.log(`seeded ${products} products`);
await db.$pool.end();
