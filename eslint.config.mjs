import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    ".open-next/**",
    ".wrangler/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
  ]),
  // The dependency rule (ADR-0001): the domain core knows nothing about frameworks, storage or UI.
  {
    files: ["src/core/**/*.ts"],
    ignores: ["src/core/**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "react",
                "react-dom",
                "react/*",
                "next",
                "next/*",
                "@/adapters/*",
                "@/features/*",
                "@/ui/*",
                "@/server/*",
                "@/api/*",
                "drizzle-orm",
                "drizzle-orm/*",
                "dexie",
                "mysql2",
                "mysql2/*",
                "three",
                "@react-three/*",
              ],
              message:
                "src/core is framework-free: depend on ports, not on React, Next, a database or the UI.",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
