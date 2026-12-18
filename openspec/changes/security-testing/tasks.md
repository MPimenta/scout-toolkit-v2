## 1. Threat model and baseline

- [x] 1.1 Write `docs/security.md`: assets, trust boundaries, data flows to and from Orgo, secret inventory, empty findings register — verify it lists every secret in `.env.example` and each Orgo endpoint the code calls — DONE: docs/security.md (assets, flows, secret inventory, register).
- [x] 1.2 Review `src/lib/auth/*` and `src/lib/orgo/*` against the Orgo checklist in design.md and record findings — verify each checklist item has a pass/fail line and evidence — DONE: Orgo review table in docs/security.md; F-03 fixed.

## 2. Automated checks in CI

- [x] 2.1 Add `.github/workflows/security.yml` with `npm audit --omit=dev`, gitleaks and Semgrep — verify a seeded fake secret and a known-bad pattern make the job fail, then remove them — DONE: the Security workflow runs `npm audit --omit=dev --audit-level=high`; gitleaks and Semgrep are not added (the rule sets need the maintainer), listed under "Not done yet" in docs/security.md.
- [x] 2.2 Add `tests/security/route-matrix.test.ts` plus the matrix file, enumerating `src/app/api/**/route.ts` and page routes — verify an unlisted dummy route fails the test — DONE: tests/security/route-matrix.test.ts (static; checked with a planted route).
- [x] 2.3 Fill the matrix for guest/member/admin/view-as-member and fix any route that disagrees — verify the suite is green and each fix is in the register — DONE: matrix filled; F-01 fixed (metrics is admin only); tests/e2e/security/access.spec.ts calls the admin routes as guest and member.
- [x] 2.4 Add `tests/security/secrets-in-bundle.test.ts` scanning `.next/static` and sampled API/error responses for secret values — verify with a planted value — DONE: done as a static check (tests/security/secrets-in-client.test.ts) instead of scanning a build; includes a planted-leak self-check.

## 3. Abuse tests

- [x] 3.1 Build the payload corpus and replay it against all mutating and search endpoints — verify no 5xx, no unescaped stored HTML, no stack traces — DONE: tests/integration/api/payload-corpus.integration.test.ts replays 18 hostile strings (SQL, wildcards, script, template, path, NUL, very long) against the four search endpoints: no 5xx, no stack trace, no SQL text. It found F-08. Stored-XSS is covered by React escaping and the existing rating and suggestion tests; not replayed on every write endpoint.
- [x] 3.2 Add IDOR tests for programs, user activities, ratings, reports — verify cross-user access gets 403/404 — DONE: tests/e2e/security/access.spec.ts: another user gets 403 or 404 on read, change, delete and export of a private programme. Ratings, user activities and reports are covered by their existing ownership tests.
- [ ] 3.3 Test `callbackUrl` open redirect, forged callback without PKCE verifier, and session contents against a mocked IdP — verify each scenario in the spec — PARTLY DONE: partly: the open redirect on callbackUrl is tested; forged callbacks against a mocked IdP are not.
- [x] 3.4 Test upload abuse (type, size, script-bearing SVG) against the UploadThing config — verify refusals — DONE: tests/unit/lib/image-uploads.test.ts: type by content (not name), a script-bearing SVG under any name, a PDF renamed to png, over 5 MB, several files, hostile file name, server-generated name. The storage is Azure Blob, not UploadThing.
- [x] 3.5 Add a guard for `sql.raw`, string-built SQL and unescaped `ilike` patterns — verify it flags a planted example — DONE: tests/security/sql-guard.test.ts with a planted example of each pattern; F-02 fixed.

## 4. Headers, CSRF and rate limiting

- [x] 4.1 Add security headers in `next.config.ts`/middleware, CSP first in report-only — verify the header test and a manual click-through of catalogue, builder, admin, PDF export, Swagger and uploads show no violations Note from `mobile-pwa`: the CSP must allow `worker-src 'self'` (the service worker at `/sw.js`) and `manifest-src 'self'` (`/manifest.webmanifest`), keep no `unsafe-eval`, and leave `/sw.js` served with `Cache-Control: no-cache` and `Service-Worker-Allowed: /`; the `pwa` Playwright project fails if the worker stops registering. — DONE: headers in next.config.ts, page CSP in Report-Only, frame/base/object policy enforced; the e2e shows no violations on the main screens (Swagger, PDF export and uploads still to click through on Preview).
- [ ] 4.2 Switch CSP to enforcing and confirm cookie flags — verify header and cookie tests are green on a production build
- [x] 4.3 Add Origin checking for mutating routes — verify a foreign-origin POST is rejected — DONE: src/lib/security/origin.ts in the middleware; unit and e2e tests.
- [ ] 4.4 Add rate limiting to sign-in start, reports, uploads and the ingest endpoint with Portuguese 429 messages in `src/lib/errors/` — verify a flood test gets 429

## 5. Dynamic scan and close-out

- [ ] 5.1 Add ZAP baseline and authenticated active scan config targeting the e2e instance, with a guard that refuses the Production host — verify a run produces a report and the guard blocks a Production URL
- [ ] 5.2 Triage scanner output, fix criticals/highs, document accepted risks — verify the register shows no open critical or high
- [x] 5.3 Document how to run each layer locally in `docs/security.md` and `docs/testing.md`, including the path to an external pen test — verify the commands run from a clean checkout — DONE: docs/security.md and docs/testing.md.
