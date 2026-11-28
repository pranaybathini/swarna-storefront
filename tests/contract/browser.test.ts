import "fake-indexeddb/auto";
import { createBrowserRepos, SwarnaDB } from "@/adapters/browser";
import { repoContract } from "./repos.contract";

repoContract("browser (IndexedDB)", async () =>
  createBrowserRepos(new SwarnaDB(`test-${crypto.randomUUID()}`)),
);
