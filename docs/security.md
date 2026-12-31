# Security

What the Kit de Atividades protects, how data and secrets move, what has been checked and what is still open. It is the baseline of the `security-testing` change; the findings register at the end is kept up to date as things are found and fixed.

Scope: our own application, on local, e2e and Preview environments. Orgo (`eaep.escoteiros.pt`) belongs to the association's supplier and is **not** attacked; only our side of the integration is tested. Nothing in this document is to be run against Production without the maintainer's sign-off.

## Assets

| Asset | Why it matters |
| --- | --- |
| Leaders' identity (name, email, Orgo `sub`) | Personal data of volunteers; the email decides who is an admin |
| `ORGO_API_TOKEN` | Can create events and read members and units in the association's system |
| `ORGO_CLIENT_SECRET` | Lets a party pose as this application to Orgo |
| Programmes, ratings, comments, suggestions, reports | User-generated content, some of it private (programmes are private by default) |
| Usage events | Pseudonymous browsing events, kept 13 months, with an opt-out |
| Activity catalogue | Public to signed-in and guest readers; written only by admins (and members' proposals when that feature is on) |
| Images in Azure Blob | Served through `/media/activity-images/<name>` |

## Trust boundaries and data flows

```
Browser ──HTTPS──▶ App Service (Next.js) ──private network──▶ PostgreSQL
                       │  ├──HTTPS──▶ Orgo: /authorize, /api/v1/oauth/token, /api/v1/oauth/userinfo (sign-in)
                       │  ├──HTTPS──▶ Orgo API with Api-Token: events, members, units (server only)
                       │  ├──HTTPS──▶ Azure Blob Storage (activity images)
                       │  └──HTTPS──▶ Anthropic API (activity review; activity text only, no user data)
GitHub Actions ──Bearer CRON_SECRET──▶ /api/usage/purge
```

- The browser never talks to Orgo's API: the browser is redirected to Orgo to sign in and comes back with a code; the server exchanges it.
- The Orgo write token is only used in `src/lib/orgo/*` on the server. The route files that call it check the session first.
- The review prompt is built from an allow-list of activity fields; no author, user id, name or email is sent (`src/lib/review/prompt.ts`, tested).
- Sessions are database sessions (Drizzle adapter): the cookie holds an opaque id, not claims.

## Secret inventory

Names are those of `.env.example`; values live in the App Service settings (Preview and Production) or in `.env.local` (never committed, never printed).

| Variable | Secret | Used by | Reaches the browser |
| --- | --- | --- | --- |
| `NEXTAUTH_SECRET` | yes | Auth.js session and CSRF protection | no |
| `ORGO_CLIENT_ID` | no (public client id) | OAuth sign-in | only inside the redirect URL |
| `ORGO_CLIENT_SECRET` | yes | Token exchange at Orgo | no |
| `ORGO_ISSUER` | no | Orgo base URL | no |
| `ORGO_API_TOKEN` | yes | Orgo event, member and unit calls | no |
| `DATABASE_URL` | yes | PostgreSQL connection | no |
| `AZURE_STORAGE_ACCOUNT`, `AZURE_STORAGE_CONNECTION_STRING` | connection string: yes | Image upload and serving | no |
| `ANTHROPIC_API_KEY`, `REVIEW_MODEL` | key: yes | Activity review (`activity-review` flag) | no |
| `CRON_SECRET` | yes | Bearer token for `/api/usage/purge` | no |
| `ADMIN_EMAILS`, `REVIEWER_EMAILS` | no, but they grant roles | Admin promotion at sign-in; review allow-list | no |
| `FEATURES` | no | Feature flags | flag names only |
| `E2E_LOGIN` | enables a test login | Test-only route, refused in production | no |
| `NODE_ENV` | no | Runtime mode | no |

`tests/security/secrets-in-client.test.ts` fails if a client component reads one of these secrets, imports a server-only module, or if a `NEXT_PUBLIC_` variable is named like a secret.

## Orgo sign-in review

| Check | Result | Evidence |
| --- | --- | --- |
| Authorization code with PKCE | Pass | `checks: ['pkce']` in `src/lib/auth/orgo-provider.ts`; Orgo requires it |
| `state` is off | Accepted risk | Orgo echoes Auth.js's long `state` back truncated, which fails the check. The `code_verifier` is kept in an HttpOnly cookie bound to the browser that started the flow, so a forged callback without it is refused (login CSRF is covered by PKCE) |
| Redirect URI | To confirm by hand | Must be exact-match at Orgo (Preview and Production URLs only); not checkable from this repository |
| Client authentication | Pass | `client_secret_basic`; the secret stays on the server |
| Provider and email checks after sign-in | Pass | `signIn` callback refuses any provider other than `orgo` and a profile without an email |
| Session | Pass | Database sessions; role is read from the database on every session read, not from the token |
| Role promotion | Fixed (F-03) | Admin email list is applied only when Orgo does not say the email is unverified |
| Token and profile never logged | Pass | No `console.*` or logger call prints a token, secret, account or profile (searched) |
| `ORGO_API_TOKEN` never in a bundle or response | Pass | Not imported by any client component (test above); error responses go through the shared handler, which sends Portuguese messages only |
| Callback URL | Pass | `callbackUrl` pointing to another site is not followed (`tests/e2e/security/access.spec.ts`) |

## What is checked automatically

| Layer | Where | What it proves |
| --- | --- | --- |
| Access matrix | `tests/security/route-matrix.test.ts` | Every API route is classified; an admin route has an admin guard in every handler; a public route exports no write method; a new unlisted route fails the build |
| Access over HTTP | `tests/e2e/security/access.spec.ts` | Guest gets 401 and member 403 on every admin read and the main admin writes; a cross-origin write is refused (403); another user cannot read, change, delete or export a private programme; `callbackUrl` is not an open redirect |
| Hostile input | `tests/integration/api/payload-corpus.integration.test.ts` | 18 hostile strings (SQL, wildcards, script, template, path, NUL, very long) against the search endpoints: no 5xx, no stack trace, no SQL text, and a `%` is matched as text |
| SQL guard | `tests/security/sql-guard.test.ts` | No `sql.raw`, no `db.execute` with a built string, no ILIKE pattern from a typed term without escaping (`src/lib/db/like.ts`) |
| Secrets stay on the server | `tests/security/secrets-in-client.test.ts` | See above |
| Headers | `tests/unit/lib/security-headers.test.ts`, `tests/e2e/mvp/security-headers.spec.ts` | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS in production, an enforced `frame-ancestors 'none'` policy, a report-only page policy that reports nothing on the main screens |
| Origin check | `src/lib/security/origin.ts`, `tests/unit/lib/origin-check.test.ts` | A browser write from another origin is refused before the route runs |
| Dependencies | `.github/workflows/security.yml` (`npm audit --omit=dev --audit-level=high`; pull requests that change dependencies, and every Monday) | No known high or critical advisory in production dependencies |
| Existing | `tests/unit/api/*`, `tests/integration/api/*` | Input validation with Zod, ownership checks, the rate limit on guest reports and uploads, upload type and size |

Run them locally:

```
npm run test:run -- tests/security          # static checks (seconds)
npx playwright test tests/e2e/security      # access over HTTP (needs the e2e database, see docs/testing.md)
npx playwright test --project=mvp tests/e2e/mvp/security-headers.spec.ts
npm audit --omit=dev --audit-level=high
```

## Not done yet

- **Dynamic scan (ZAP baseline and authenticated active scan).** Not run. When it is, target only the e2e instance or Preview, authenticate with the e2e session (`E2E_LOGIN=1`), and keep a guard that refuses the Production host.
- **Enforcing the page CSP.** The full policy is report-only and reports nothing on the main screens. Before it is enforced, click through PDF export, uploads and (with `api-docs` on) Swagger on Preview.
- **Rate limiting on sign-in start and on the review import.** Reports, uploads and usage events have limits; sign-in start is Auth.js and Orgo's.
- **Static analysis and secret scanning in CI (Semgrep, gitleaks).** The workflow only runs the dependency audit; adding the other two needs the maintainer to pick the rule sets.
- **External penetration test.** Hand over this document, the access matrix and a Preview account with each role; ask for the Orgo flow, the admin area, uploads and the Orgo write calls to be tried first.

## Findings register

| Id | Severity | Finding | Status |
| --- | --- | --- | --- |
| F-01 | Low | `/api/metrics` answered without a session and listed platform, Node version, process id and memory (behind the `api-docs` flag, so off in the MVP) | Fixed: admin only; in the access matrix |
| F-02 | Low | Admin user search and public programme search put `%` and `_` typed by the user into ILIKE patterns, so a term matched more than it said | Fixed: `likePattern` everywhere; a guard test fails on new unescaped patterns |
| F-03 | Low | Admin promotion by `ADMIN_EMAILS` did not look at `email_verified` | Fixed: an explicit `false` from Orgo blocks the promotion |
| F-04 | Info | The page CSP is report-only (Next.js inline scripts need `'unsafe-inline'`; nonces are not used) | Open: enforce after a Preview click-through |
| F-05 | Moderate | Production dependencies with advisories: `next` 15.5.28 (image optimisation SVG bypass, Edge-runtime cookie exposure, response injection), `swagger-jsdoc` and its `glob`/`minimatch` | See the status line in the commit that upgrades; `npm audit` is the source of truth |
| F-06 | Info | Writes check `Origin` only when the browser sends it; non-browser clients are not affected by CSRF | Accepted |
| F-07 | Info | `state` is off in the Orgo flow | Accepted, see the review table |
| F-08 | Low | A NUL character in a search term made PostgreSQL fail and the four search endpoints answered 500 (found by the hostile-input corpus) | Fixed: `escapeLike` drops NUL characters |
