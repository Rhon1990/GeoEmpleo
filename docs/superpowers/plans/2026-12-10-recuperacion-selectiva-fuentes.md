# Recuperación selectiva de fuentes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Capturar todas las fuentes a la 01:37 y volver a consultar solo las pendientes a las 03:37 y 05:37, conservando el estado entre despliegues.

**Architecture:** Un archivo público pequeño `data/ingestion-status.json` acompaña al catálogo completo con el mismo `checkedAt` y `pendingSourceIds`. El runner existente procesa la selección; el CLI fusiona el informe con el estado previo. Los workflows validan la coherencia local y la publicación HTTPS.

**Tech Stack:** Node 24, TypeScript, tests `node:test`, GitHub Actions y Firebase Hosting.

---

### Task 1: Estado de pendientes

**Files:** Create `packages/ingestion/src/retry-state.ts`; create `tests/ingestion-retry-state.test.ts`.

- [ ] **Step 1: Write the failing tests.** Assert that `parseIngestionStatus({checkedAt, pendingSourceIds:['a','b']}, checkedAt)` accepts valid data, rejects duplicates, invalid IDs and mismatched dates. Assert that `nextIngestionStatus(report, previous, true)` removes recovered IDs and retains failures, while `nextIngestionStatus(report, null, false)` starts a new day from only current failures.
- [ ] **Step 2: Run** `node --test tests/ingestion-retry-state.test.ts` and confirm failures caused by the absent functions.
- [ ] **Step 3: Implement** `IngestionStatus {checkedAt:string;pendingSourceIds:string[]}`, `parseIngestionStatus(value:unknown, expectedCheckedAt:string)` and `nextIngestionStatus(report:RunReportSummary, previous:IngestionStatus|null, selective:boolean)`. Validate ISO date equality, unique source IDs matching `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, then update a set of pending IDs for every source result. Require previous state for selective runs.
- [ ] **Step 4: Run** `node --test tests/ingestion-retry-state.test.ts` and commit the focused change.

### Task 2: Preparación y CLI

**Files:** Modify `tools/prepare-daily-refresh.mjs`, `packages/ingestion/src/cli.ts`, `tests/daily-refresh-preparation.test.ts`, `tests/ingestion-cli.test.ts`.

- [ ] **Step 1: Write failing tests** for a same-day partial catalogue selecting only pending IDs; success state skipping; absent state forcing a complete capture; mismatched state aborting; and an injected CLI writing merged status to a temporary path.
- [ ] **Step 2: Run** `node --test tests/daily-refresh-preparation.test.ts tests/ingestion-cli.test.ts` and confirm the new cases fail for missing behavior.
- [ ] **Step 3: Implement preparation** to fetch `calls-full.json` and optional `ingestion-status.json` from the same origin. On same-day partial return `{required:true,sourceIds:pendingSourceIds}`; on same-day complete return `{required:false,sourceIds:null}`; on missing state return a full capture. Write catalogue and available state locally when required or forced. Emit `source_ids` as one-line JSON to `GITHUB_OUTPUT`.
- [ ] **Step 4: Implement CLI** with an optional injected status path and source selection. Pass `sourceIds` to `runDaily`, read previous status for a selective run, call `nextIngestionStatus`, and write JSON atomically. Preserve the current injected-test API when no status path is provided. Parse `GEOEMPLEO_SOURCE_IDS` only in the main entry point.
- [ ] **Step 5: Run** both targeted test files and commit.

### Task 3: Motivos seguros de fallo

**Files:** Modify `packages/ingestion/src/runner.ts`, `tests/ingestion-runner.test.ts`.

- [ ] **Step 1: Write failing tests** showing HTTP 429, HTTP 403, timeout, empty snapshot and an error containing `credential=secret`. Assert specific safe codes for known failures and absence of the secret from report and logs.
- [ ] **Step 2: Run** `node --test tests/ingestion-runner.test.ts` and confirm these cases fail for the generic reason.
- [ ] **Step 3: Implement** a small `sourceFailureReason(error:unknown)` classifier that emits only codes such as `source_http_429`, `source_timeout`, `source_empty_snapshot` or `source_fetch_or_validation_failed`. Keep Accenture's existing specialized codes when available; never serialize the original message.
- [ ] **Step 4: Run** the runner tests and commit.

### Task 4: Workflows y publicación

**Files:** Modify `.github/workflows/daily-offers.yml`, `.github/workflows/deploy-ui.yml`, `firebase.json`, `tests/daily-workflow-publication.test.ts`, `tests/ui-workflow-publication.test.ts`; create `tools/validate-ingestion-status.mjs`, `tests/ingestion-status-validation.test.ts`.

- [ ] **Step 1: Write failing tests** for `37 1,3,5 * * *`, passing `source_ids` to the CLI, preserving status during UI deploy, local date parity and remote status parity. Cover 404 migration and failed remote response.
- [ ] **Step 2: Run** the three targeted workflow/status test files and confirm the new cases fail for missing behavior.
- [ ] **Step 3: Implement** the three cron windows, `GEOEMPLEO_SOURCE_IDS: ${{ steps.refresh.outputs.source_ids }}`, local status validation before build, and HTTP comparison of `ingestion-status.json` on both origins after publication. Add no-cache for the status file. Make UI deploy recover and verify the existing status before and after deployment.
- [ ] **Step 4: Run** targeted tests, `npm run typecheck`, `npm test` and commit.

### Task 5: Contexto y cierre QA

**Files:** Modify `docs/project-context.md` and `infra/apps-script-daily-refresh/README.md` only where the operational schedule and emergency watchdog are described.

- [ ] **Step 1: Document** the three planned windows, selective retries, partial-state preservation and the watchdog's emergency exception.
- [ ] **Step 2: Run** `npm run check`, `git diff --check` and inspect the complete diff. If a local restriction blocks one command, rerun with the minimal required permission and report the evidence.
- [ ] **Step 3: Verify** that the worktree is clean after focused commits and that deployment remains pending for review.
