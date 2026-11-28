# ADR-0001 · Dual-runtime data layer (MySQL ⇄ browser) via ports & adapters

- Status: Accepted · 2026-11-27

## Context

Local development and self-hosting use MySQL in Docker. The public showcase must run on Vercel with no backend, keeping all data in the visitor's browser. Both need the same behaviour.

## Decision

- Business logic lives in a framework-free `core/` package.
- Core talks to persistence and side effects only through **ports**: repositories, `RateProvider`, `PaymentGateway`, `Clock`, `IdGen`, `Notifier` and `AuthSession`.
- Two adapter sets implement those ports:
  - `adapters/mysql`: Drizzle + mysql2
  - `adapters/browser`: Dexie/IndexedDB
- The UI calls one typed `api` facade, which has two implementations:
  - **HttpApiClient**: route handlers and server actions that run use-cases on the server
  - **LocalApiClient**: runs the same use-cases in the browser
- `NEXT_PUBLIC_DATA_MODE` selects the mode at build time, so the unused adapter is tree-shaken out.

## Consequences

- ✅ One source of truth for rules. A shared **contract test suite** proves the two adapters behave the same.
- ✅ The demo needs no infrastructure, and E2E tests in CI run without Docker.
- ⚠️ In browser mode, "authorisation" is advisory, because the user controls the runtime. We accept this for a demo and label it clearly.
- ⚠️ Data fetching goes through TanStack Query in both modes instead of RSC fetching against the DB. Catalogue pages are still statically generated from seed data for SEO, and prices hydrate on the client, which they must do anyway because rates change.

## Alternatives considered

- **SQLite-WASM / PGlite in the browser:** about 1 MB of extra payload, and it still needs a separate MySQL dialect. Rejected.
- **Two separate apps:** guaranteed to drift apart. Rejected.
- **Mock API via MSW in the demo:** the business rules would be mocked rather than real. Rejected.
