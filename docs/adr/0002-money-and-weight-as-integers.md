# ADR-0002 · Money as integer paise, weight as integer milligrams

- Status: Accepted · 2026-11-27

## Context

Prices are products of weights, rates and percentages, followed by tax. Floating point produces errors like 0.1 + 0.2 ≠ 0.3, and on invoices that means a total that is off by one paisa.

## Decision

- `Paise` and `Milligrams` are **branded integer types**. Rates are `PaisePerGram`.
- Percentages are stored as **basis points** (3% = 300 bp).
- Multiplication goes through one helper, `mulDivRound(a, b, c, mode)`, which uses BigInt internally. The only rounding mode is half-up, applied **per tax component**.
- The invoice total is rounded to the rupee with an explicit "Round off" line.
- MySQL columns are `BIGINT` (money) and `INT` (mg). No `DECIMAL`/`FLOAT` arithmetic happens in SQL.

## Consequences

- ✅ Results are deterministic and the same on server and client, which property-based tests confirm.
- ⚠️ Every display must go through `formatINR()` / `formatGrams()`. A lint rule bans raw `toFixed` in UI code.
