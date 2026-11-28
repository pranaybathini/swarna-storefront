/**
 * Runs the contract against a real MySQL 8.4 in a throwaway container.
 * Skipped automatically when Docker is unavailable (set REQUIRE_DOCKER=1 in CI to fail instead).
 */
import { afterAll, describe, it } from "vitest";
import { execSync } from "node:child_process";
import { MySqlContainer, type StartedMySqlContainer } from "@testcontainers/mysql";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { createDb } from "@/adapters/mysql/client";
import { createMysqlRepos } from "@/adapters/mysql";
import { repoContract } from "./repos.contract";

const dockerUp = (() => {
  try {
    execSync("docker info", { stdio: "ignore", timeout: 10_000 });
    return true;
  } catch {
    return false;
  }
})();

if (!dockerUp && process.env.REQUIRE_DOCKER)
  throw new Error("Docker is required for the MySQL contract tests");

if (dockerUp) {
  let container: StartedMySqlContainer;
  let db: ReturnType<typeof createDb>;
  repoContract("mysql (Drizzle)", async () => {
    container = await new MySqlContainer("mysql:8.4").start();
    db = createDb(container.getConnectionUri());
    await migrate(db, { migrationsFolder: "./drizzle" });
    return createMysqlRepos(db);
  });
  afterAll(async () => {
    await db?.$pool.end();
    await container?.stop();
  });
} else {
  describe.skip("repository contract: mysql (Docker unavailable)", () => it("skipped", () => {}));
}
