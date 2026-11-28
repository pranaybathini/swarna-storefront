import "dotenv/config";
import { createDb } from "../src/adapters/mysql/client";
import { createMysqlRepos } from "../src/adapters/mysql";
import { seedRepos } from "../src/adapters/seed";
import { seedDemo } from "../src/adapters/seed-demo";
import { simulatedMarket } from "../src/adapters/market/simulated";

const url = process.env.DATABASE_URL ?? "mysql://swarna:swarna@127.0.0.1:3307/swarna";
const db = createDb(url);
const repos = createMysqlRepos(db);
const { products } = await seedRepos(repos);
await seedDemo(repos, simulatedMarket, new Date());
console.log(`seeded ${products} products, scheme plans, demo personas and history`);
await db.$pool.end();
