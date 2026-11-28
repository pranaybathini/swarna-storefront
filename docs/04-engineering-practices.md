# 04 · Engineering Practices (the SDLC pillars)

> How this project is built, verified, shipped and maintained, the way an indie dev with senior habits would run it.

## 1. Plan

- Specs live in the repo: `docs/` (research → PRD → architecture) plus **ADRs** for every decision that is hard to reverse.
- GitHub Issues + a Project board. Each PRD ID (A1, C4…) gets an issue labelled with its milestone (`m1-catalog`…).
- Definition of Ready: the issue states acceptance criteria and its edge cases.
- Definition of Done:
  - tests pass, a11y is checked, and docs and the changelog are updated
  - the feature works in **both** data modes
  - the Vercel preview has been checked

## 2. Design

- Design tokens (colour, type, space, radius, motion) live in one CSS layer, with light and dark themes.
- Components are built mobile-first. Storybook-style isolation comes from a `/dev/ui` route (excluded in prod) rather than a Storybook dependency.
- The UX writing follows two rules:
  - every number has a unit and an explanation (an "ⓘ What's in this price?" affordance)
  - no dark patterns: offer and countdown timers are real, never fake urgency

## 3. Build

- TypeScript `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
- **Branded types** for `Paise`, `Milligrams` and the ID types. Mixing them up is a compile error.
- Errors use `Result<T, E>` in core. Exceptions are reserved for real bugs. Domain errors (`QuoteExpired`, `PieceUnavailable`, `PanRequired`) are typed and mapped to user messages in one place.
- Env is validated with zod at boot. The app fails fast if a variable is missing.
- Conventional Commits, small PRs, trunk-based on `main` with short-lived branches.

## 4. Test (pyramid)

| Layer           | Tool                                                                         | What                                                             | Target                                                         |
| --------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------- |
| Unit / property | Vitest + fast-check                                                          | `core/domain`: pricing, GST, offers, schemes, money              | ≥ 95% line coverage on `core/`                                 |
| Contract        | Vitest + Testcontainers (MySQL) + fake-indexeddb                             | One repository suite run against both adapters                   | Every port method                                              |
| Use-case        | Vitest, in-memory adapters                                                   | placeOrder, redeemScheme, applyOffers…                           | Happy path + every typed error                                 |
| Component       | Testing Library + axe                                                        | Interactive components (variant picker, checkout steps)          | No a11y violations                                             |
| E2E             | Playwright (browser mode, no infra needed in CI) + nightly run in mysql mode | Critical journeys: browse→buy, scheme→redeem, admin rate→reprice | 6–8 journeys                                                   |
| Visual / perf   | Lighthouse CI                                                                | Home, PLP, PDP, Checkout                                         | Budgets in [PRD §4](./02-prd.md#4-non-functional-requirements) |

## 5. CI/CD (GitHub Actions)

```
PR:    install (cache) → lint → typecheck → unit+contract (MySQL service) → build (both modes)
       → playwright (browser mode) → lighthouse → Vercel preview URL commented on PR
main:  same + deploy demo to Vercel production
nightly: e2e against mysql mode via docker compose, dependency audit
tag v*: GitHub Release with generated notes
```

- Branch protection: required checks and a linear history.
- Renovate handles grouped weekly dependency updates. CodeQL and `npm audit` run weekly.

## 6. Release & versioning

- SemVer. `CHANGELOG.md` is kept in Keep-a-Changelog format.
- DB changes ship as **forward-only Drizzle migrations**, each reviewed as SQL. Seeds are idempotent.
- Browser-mode data has a `schemaVersion`. Dexie upgrades migrate the data, or offer "reset demo" when a change is incompatible.

## 7. Operate & observe

- `pino` JSON logs with a request ID. Errors reach the boundary with a user-safe message.
- Health endpoint `/api/health` (DB ping, last rate update age).
- Web Vitals reporting, plus Vercel Analytics on the demo.
- Optional Sentry, enabled by DSN env only.

## 8. Security & privacy

- Threat model notes in `docs/security.md`, covering PAN, payments, admin and the IDOR risk on orders.
- `SECURITY.md` explains how to report a vulnerability. Secrets never enter the repo: `.env.example` only, plus gitleaks in pre-commit and CI.
- DPDP-aligned data export and deletion.

## 9. Open-source hygiene

- MIT licence. The `README` contains a GIF, the live demo link, a one-command setup, an architecture diagram and a "what to look at" tour for reviewers.
- `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, issue and PR templates, `good first issue` labels.
- Every external asset has a licence recorded in `CREDITS.md`.
- A disclaimer that this is a fictional store, not a real business, and not tax or legal advice.

## 10. Showcase deliverables

- A case-study write-up (`docs/case-study.md`, also posted on a blog) covering the dual-runtime architecture, the pricing correctness work, and the quote-lock UX.
- An "Explore as admin" one-click demo, and a time-travel control to show schemes maturing.
