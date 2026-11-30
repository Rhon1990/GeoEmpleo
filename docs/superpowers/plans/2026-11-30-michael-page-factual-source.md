# Michael Page Factual Source Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Spanish Michael Page listings to the daily GeoEmpleo360 catalog using factual fields and original links, including every paginated page.

**Architecture:** A single connector parses the public Spain-filtered listing and validates each page before returning a complete snapshot. The existing registry, runner, municipality resolver and neutral brand handle the rest. A failed source leaves its previous catalog rows untouched.

**Tech Stack:** Node 24, TypeScript, parse5, Node test runner, existing static catalog build.

**Amendment, 30/11/2026:** Live pages report totals 2600, 2599 and 2596 in the same crawl. The user approved controlled variation with seven-day retention. For the final implementation, replace the strict cross-page equality and first-page-derived page count below with traversal through the validated `rel=next` chain, a maximum total drift of 0.5 % (minimum 10 jobs), full interior pages, a valid final page and a final raw-count check. Keep all other rejection rules. In Task 2, give this source seven-day missing retention instead of immediate removal.

---

### Task 1: Parse and capture the full Spain listing

**Files:**
- Create: `packages/ingestion/src/connectors/michael-page.ts`
- Create: `tests/ingestion-michael-page.test.ts`

- [ ] **Step 1: Write a failing parser test.** Generate `<li class="views-row"><div class="job-tile search-job-tile"><div class="job-title"><h3><a id="job-123" href="/job-detail/analista/ref/jn-112026-7143474">Analista</a></h3></div><div class="job-properties"><div class="job-location">Madrid</div></div></div></li>` inside a page with `.block-mp-theme-page-title` containing `1 España ofertas de empleo en España`. Assert page zero yields total 1, a validated HTTPS detail URL and the factual title/location. Assert an external hostname or malformed reference throws.
- [ ] **Step 2: Run `node --test tests/ingestion-michael-page.test.ts`.** Expected: failure because the connector is absent.
- [ ] **Step 3: Add `parseMichaelPageListing(html, expectedPage)`** using `documentOf`, `descendants`, `attribute`, `hasClass` and `textOf`. Read only `.search-job-tile` rows; obtain the `job-` link, `.job-location`, total and `rel=next`. Validate the detail host/path/reference, page title (`Página N` for positive page index), 30 rows except on the last page, and the expected next page URL under `/jobs/espa%C3%B1a`. Reject invalid totals, missing fields and redirects; keep a 150-page ceiling.
- [ ] **Step 4: Add a failing capture test.** Mock `/jobs/espa%C3%B1a` with 30 cards and `?page=1` with one card, total 31. Assert 31 distinct references and exactly two requested pages. Add a duplicate across pages and assert one resulting job, then add a missing last page or changed total and assert rejection. Include a broad `España` location and assert it has no map point.
- [ ] **Step 5: Add `fetchMichaelPageOffers(checkedAt, resolveCity, fetchImpl=fetch)`.** Fetch pages 0 through `ceil(total/30)-1` sequentially via `fetchHtml` and `retryTransient`, with a 1.5 s pause between live requests. Enforce total stability and full raw page coverage, deduplicate by `JN-...` reference, and return `PublicJob[]` only after the last page succeeds. Populate `sourceId:'michael-page-oficial'`, `source:'Michael Page · intermediaria'`, `employer:'Michael Page (intermediaria)'`, `publishedAt:dateInSpain(checkedAt)`, `dateKind:'observed'`, `applicationRegistration:'external_required'`, factual city/province/region and a short original paragraph pointing to the external detail. Resolve municipality only when unique, never from broad Spain/province-only locations. Do not copy summaries, descriptions, salary text or images.
- [ ] **Step 6: Run `node --test tests/ingestion-michael-page.test.ts` and `npm run typecheck`.** Expected: pass.
- [ ] **Step 7: Commit connector and its tests** as `feat: capture factual Michael Page listings`.

### Task 2: Register the source in daily ingestion

**Files:**
- Modify: `packages/ingestion/src/registry.ts`
- Modify: `packages/ingestion/src/runner.ts`
- Modify: `tests/ingestion-michael-page.test.ts`

- [ ] **Step 1: Add a failing runner test.** Build a temporary catalog, gazetteer and 31-card mocked listing. Run `runDaily` with `sourceIds:['michael-page-oficial']` and assert success, unique catalog IDs and `dateKind:'observed'`. Run again with a failed second page and assert source failure with the prior rows retained.
- [ ] **Step 2: Run `node --test tests/ingestion-michael-page.test.ts`.** Expected: failure while the source is not registered.
- [ ] **Step 3: Register** `{id:'michael-page-oficial',name:'Michael Page · intermediaria',countryCode:'ES',kind:'ats',status:'active',endpoint:'https://www.michaelpage.es/jobs/espa%C3%B1a',licenseUrl:'https://www.michaelpage.es/terminos-condiciones'}` in `registry.ts`. Add the ID to `implementedSourceIds` and dispatch to `fetchMichaelPageOffers` in `runner.ts`. Do not add a brand mapping; the current neutral asset is intentional.
- [ ] **Step 4: Run the focused test and `npm run typecheck`.** Expected: pass.
- [ ] **Step 5: Commit** as `feat: add Michael Page to daily source registry`.

### Task 3: Document and verify release readiness

**Files:**
- Modify: `docs/fuentes-de-ofertas.md`
- Modify: `docs/project-context.md`
- Modify: `docs/superpowers/specs/2026-11-30-michael-page-factual-source-design.md` (clarify the verified `/jobs/espa%C3%B1a` route)

- [ ] **Step 1: Document** the active source, facts-only treatment, neutral visual, pagination and failure retention in the source inventory. Add a short dated project-context note; avoid a historical count represented as current.
- [ ] **Step 2: Run `node --test tests/ingestion-michael-page.test.ts`, `npm run typecheck`, `npm test`, and `npm run build:web:static`.** Expected: all pass with no production catalog replacement.
- [ ] **Step 3: Try one direct live capture** using the connector with an isolated output and no publication. Check coverage against the Spain total and inspect representative URLs and locations. If the portal or environment rejects automated access, do not claim live capture or publication; keep the source inactive until it can be verified in the runner environment.
- [ ] **Step 4: Review `git diff --check`, `git status` and source-specific test output.** Commit docs and any focused correction as `docs: record Michael Page source behavior`.
