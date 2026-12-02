# Employment filters implementation plan

> Execute inline with superpowers:executing-plans, using the existing isolated worktree and approved specification.

**Goal:** Preview three accurate, combinable employment filters without publishing.
**Architecture:** Optional employment metadata and one shared conservative normalizer in the web read model. Local/static searches apply the same predicate before geographic filtering and pagination; structured connector fields take precedence.
**Tech Stack:** Native JavaScript modules, TypeScript ingestion, Node test runner, existing responsive CSS.

- [x] Add failing behavioral tests for combinations, unknown/negated/contradictory conditions, and structured field priority in `tests/web-employment-filters.test.ts`; run with `node --test tests/web-employment-filters.test.ts`.
- [x] Implement `apps/web-preview/public/employment.mjs`: allowed values, evidence, optional metadata, normalization and URL parameter validation. Extend `PublicJob` and enrich structured fields verified in Randstad and Lever adapters. Preserve unknowns.
- [x] Extend `catalog.mjs`, `job-projections.mjs`, `job-store.mjs`, `static-data.mjs`, and static build so classification survives summary projection and list/map searches agree. Add tests for both delivery paths, parameters and projection.
- [x] Add three accessible selectors to `index.html`, compact responsive CSS, shared URL state/reset and detail labels in `app.mjs`. Extend active-filter detection, share URL allowlist, analytics allowlist and asset routing. Refresh relevant import cache versions.
- [ ] Run focused tests, typecheck, full tests and static build. Latest full suite and preview server restart remain pending after an automatic approval review account error (403); previous full suite and visual checks passed. Record real catalog coverage, update project context, start isolated preview with existing restricted Maps config and inspect desktop/tablet/mobile in Chrome. Deliver preview URL and explicit validation limits; no merge or deployment.
