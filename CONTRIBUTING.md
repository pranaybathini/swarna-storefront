# Contributing to Swarna

Thanks for helping. Swarna is a reference store, so changes are judged on correctness first and polish second.

## Setup

```sh
npm install
npm run dev            # browser mode: data lives in IndexedDB, no services needed
```

For the MySQL runtime:

```sh
npm run db:up && npm run db:migrate && npm run db:seed
npm run dev:mysql
```

## Before you open a PR

Run `npm run check` (format check, lint with zero warnings, typecheck, tests, build). CI runs the same steps, plus the MySQL contract suite against a real container.

## Rules that are enforced in review

- **Money is integer paise.** Never use floats for an amount. Use the helpers in `src/core/domain/units.ts`. See [ADR-0002](docs/adr/0002-money-and-weight-as-integers.md).
- **`src/core` is framework-free.** No React, Next or database imports there. Adapters implement the ports in `src/core/ports`.
- **A new repository adapter must pass `tests/contract/repos.contract.ts`.**
- **UI follows the brand guidelines** in [the brand guidelines](docs/brand-guidelines.md), including the Open Jewellery Standard rules (for example, never hide the price breakup, and never show rate movement in red and green). If you change a colour token, `tests/brand/contrast.test.ts` must still pass.
- **3D renders:** if you change a model recipe, regenerate thumbnails with `npm run render:thumbs` while the dev server is running.

## Commits

Use conventional commits (`feat(scope): …`, `fix: …`, `docs: …`). Keep each PR to one change.

See [AGENTS.md](AGENTS.md) for the full list of architecture, security and UI rules.
