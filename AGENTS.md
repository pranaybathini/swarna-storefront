<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Swarna: notes for coding agents and new contributors

An Indian jewellery store (fictional) that prices every piece from a live metal rate. Next.js 16, React 19, TypeScript (strict), Tailwind 4, three.js. One codebase runs in two data modes, `browser` (IndexedDB, no backend) and `mysql`.

## Commands

| Task                                                  | Command                                                                       |
| ----------------------------------------------------- | ----------------------------------------------------------------------------- |
| Dev server (browser mode, port 3200)                  | `npm run dev`                                                                 |
| Everything CI runs (format, lint, types, test, build) | `npm run check`                                                               |
| One test file                                         | `npx vitest run path/to/file.test.ts`                                         |
| User-flow smoke test (needs a running dev server)     | `npm run smoke`                                                               |
| MySQL stack                                           | `npm run db:up && npm run db:migrate && npm run db:seed && npm run dev:mysql` |

Run `npm run check` before you finish. Warnings fail lint; there is no "fix later".

## Architecture rules (enforced where noted)

- **`src/core` is framework-free** (ESLint enforces it): no React, Next, database or UI imports. It talks to the world through ports in `src/core/ports`. Adapters (`src/adapters`) implement them; UI (`src/features`, `src/ui`) calls procedures through `src/api`.
- **Every operation is a procedure** in `src/core/api/procedures.ts`: a Zod input schema plus a use case. Both transports (browser and HTTP) run the same map. Validate input with Zod at the boundary; never trust the client.
- **Authorisation lives in use cases** (`guard.ts`), never only in the UI.
- A new repository adapter must pass `tests/contract/repos.contract.ts`.

## Domain rules

- **Money is integer paise, weight is integer milligrams**, as branded types from `src/core/domain/units.ts`. No floats for amounts, no casts around the brands (`formatINR` accepts both `Paise` and `PaisePerGram`).
- Prices come from one engine, `quote()`. Do not recompute a price in the UI.
- All rates come from one feed (`src/adapters/market/live.ts`), refetched on every visit. Gold import duty is set per metal there; update it when a Budget changes it.
- Changing the seed catalogue (`seed/catalog.ts`)? Bump `SEED_VERSION` in `src/api/local-transport.ts` so existing browsers reseed.

## Security rules

- Demo affordances (personas, time travel, on-screen OTP) are **off by default on a server**; `SWARNA_DEMO=1` opts in. Never default them on.
- Session tokens are HttpOnly cookies and only ever stored hashed. Never return secrets from a procedure.
- The RPC route checks Origin, caps body size and rate-limits callers. Keep those when you touch it.
- Secrets live in `.env.local` (git-ignored). `.env.example` holds placeholders only.
- No `dangerouslySetInnerHTML` except the escaped JSON-LD in the product page.

## UI rules

- Follow `docs/brand-guidelines.md` (the Open Jewellery Standard). Never show the price without its breakup. Rate movement is neutral (triangle and sign), never green or red.
- Controls use the default cursor, not a pointing hand. Draggable 3D stages use grab.
- Anything that differs between server and client (live rates, times) must render only after mount (`useMounted`) or it will fail hydration.
- Every 3D interaction needs a keyboard or reduced-motion path. Keep text contrast passing (`tests/brand/contrast.test.ts`).
- Prefer a small component in its feature folder over growing a large file.

## Conventions

- Conventional Commits (`feat(scope): …`, `fix: …`, `docs: …`). One change per commit.
- Prettier and ESLint are authoritative. Do not disable a lint rule without a one-line reason.
- Comments say why, not what. Delete dead code instead of leaving it.
- Stock photos live in `public/photos` and must be listed in `CREDITS.md`. No photographs of people.
