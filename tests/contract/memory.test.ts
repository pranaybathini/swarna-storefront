import { createMemoryRepos } from "@/adapters/memory";
import { repoContract } from "./repos.contract";

repoContract("memory", async () => createMemoryRepos());
