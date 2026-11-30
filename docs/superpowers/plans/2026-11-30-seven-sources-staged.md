# Seven Sources Staged Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Register seven requested employers and publish factual Spanish offers only from sources whose daily listing, pagination and links can be verified.

**Architecture:** Reuse `sourceRegistry`, `runner`, Bizneo, Workday and SuccessFactors adapters. Keep authorization-required sources out of `implementedSourceIds`; fail closed when a candidate source cannot be validated, preserving its old catalog via the existing runner reconciliation.

**Tech Stack:** TypeScript on Node 24, `node:test`, HTML DOM helpers, static web preview.

---

### Task 1: Record source status and rights

**Files:** Modify `packages/ingestion/src/registry.ts`, `docs/fuentes-de-ofertas.md`, `docs/project-context.md`; test `tests/ingestion-employer-source-eligibility.test.ts`.

- [ ] Add a registry assertion for every requested source ID and expected status. Confirm the test fails before editing the registry.
- [ ] Add the seven registry entries with official entry URLs and rights evidence. Keep Manpower, El Jornalero and Vall Companys as `authorization_required`; Tragsa as `authorization_required` until both access and rights are resolved.
- [ ] Run `node --test tests/ingestion-employer-source-eligibility.test.ts` and confirm the expected statuses pass.

### Task 2: Grupo AN factual Bizneo adapter

**Files:** Modify `packages/ingestion/src/connectors/bizneo.ts`, `packages/ingestion/src/runner.ts`; test `tests/ingestion-employer-boards.test.ts`.

- [ ] Add failing tests for two pages, a listing row without municipality, rejection of an external detail URL, duplicate pages and factual-only paragraphs.
- [ ] Add a Grupo AN Bizneo board with explicit factual-only and optional-city behavior. A missing city must not produce a map point; other Bizneo boards retain their current parsing behavior. Use `dateKind:'observed'` when the official date is absent.
- [ ] Wire only the validated board into the runner and run the targeted tests.
- [ ] Run a live source-only ingest into a temporary catalog and inspect sample official URLs, page count and mapped locations. Do not activate if this fails.

### Task 3: Barceló Workday adapter

**Files:** Modify `packages/ingestion/src/connectors/workday-official.ts`, `packages/ingestion/src/runner.ts`; test `tests/ingestion-repsol-ey-pwc.test.ts`.

- [ ] Add failing tests for `JR` IDs, one/two-segment job paths, filtered pagination and ambiguous hotel locations. Keep existing Repsol/Santander/Iberdrola cases passing.
- [ ] Configure `locationCountry` with Spain ID, verify the nested country facet and its count, and extract only factual fields. Ambiguous location strings remain without markers.
- [ ] Run the targeted tests and source-only live ingest. Compare unique IDs and total against the filtered Workday response and inspect links.

### Task 4: Grupo Fuertes SuccessFactors adapter

**Files:** Modify `packages/ingestion/src/connectors/successfactors-boards.ts` or add a focused factual variant if the existing adapter requires copied descriptions; modify `runner.ts`; test `tests/ingestion-employer-boards.test.ts`.

- [ ] Add failing tests for Spain-only rows, detail URL validation, pagination and factual-only text.
- [ ] Configure the board and avoid importing Portugal or other countries. Use the existing city resolver; unverified locations have no marker.
- [ ] Run targeted tests and a live source-only ingest. Compare page coverage and inspect individual links. Leave source inactive if access or pagination cannot be validated.

### Task 5: UI attribution and final QA

**Files:** Modify `apps/web-preview/public/index.html` only for active source attribution; do not add logos without permission. Update `docs/project-context.md` with verified counts and activation state.

- [ ] Check that cards and detail use the existing neutral presentation, and every active offer links to its validated official detail URL.
- [ ] Run `GEOEMPLEO_PYTHON=/private/tmp/geoempleo-preprod-venv/bin/python npm run check` and `npm run build:web:static`.
- [ ] Inspect diff and confirm no generated catalog or unrelated user files enter the commit. Report any source still awaiting authorization or real access.
