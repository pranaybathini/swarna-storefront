import { z } from "zod";

/** NEXT_PUBLIC_* values are inlined at build time, so the unused adapter is tree-shaken away. */
export const DATA_MODE = z
  .enum(["browser", "mysql"])
  .catch("browser")
  .parse(process.env.NEXT_PUBLIC_DATA_MODE);
export const isBrowserMode = DATA_MODE === "browser";
