# P0 baseline for the PrepEdge portfolio demo

**21 December 2026** · [Delivery plan](redesign-plan.md#delivery-plan) · [Tested revision](https://github.com/GitRohanM/PrepEdge-v2/commit/58236c2357ae1eb8e9d61043a5cbaa1959a4bbd1)

**P0 is complete. Guest isolation is the next step.** A visitor can finish the existing sample without signing in. Opening the page still triggers session and analytics requests. The development build attempted to load two remote scripts even with `PREPEDGE_MODE=portfolio` set.

## What worked

Both `/#demo` and `/#how-it-works` reached [the same sample](../components/landing/InteractiveDemo.jsx#L77). Selecting an answer showed its fixed score and tip. Advancing cleared the selection. **Start over** returned to Behavioral with no score. The browser recorded no additional API or analytics requests during selection, advance or reset.

| Topic | Example A | Example B |
| --- | ---: | ---: |
| Behavioral | 48 | 92 |
| Technical | 89 | 36 |
| System design | 52 | 91 |

These are authored examples. The interface shows one selection at a time. Typed rewrites and comparison are planned for P2.

## What P1 needs to isolate

| Observed behavior | P1 acceptance check |
| --- | --- |
| `GET /portfolio` returned 404 in development and production. The development result was unchanged with the proposed mode flag set. | With a valid setting, show the guest sample. With a missing or invalid setting, show setup guidance before mounting the account interface. |
| Each development page load attempted to fetch `/v1/script.debug.js` and `/v1/speed-insights/script.debug.js` from `va.vercel-scripts.com`. The browser blocked both requests. | Exclude [Analytics and Speed Insights](../app/layout.js#L75). Fail the check on any external attempt, including one that gets blocked. |
| The built app requested both local `/_vercel/` scripts and prefetched `/contact`, `/login` and `/signup`. The test stubbed the scripts, so their subsequent behavior remains unknown. | The guest page loads only its own assets and controls. Check prefetches as well as explicit navigation. |
| With local auth routes active, [the visitor lookup](../components/landing/Navbar.jsx#L24) returned 401 for a guest. [SessionProvider](../app/providers.js#L8) requested `/api/auth/session`, which returned 500 with `MissingSecret` in development and `UntrustedHost` in production. | Neither lookup runs in guest mode. Keep the test free of account credentials. |
| [Start](../app/api/interviews/start/route.js#L12) and [answer](../app/api/interviews/answer/route.js#L12) each invoked the mocked database connection and counter update once before the mocked 401. [Complete](../app/api/interviews/complete/route.js#L8) invoked neither. | Reject real API calls before [rate limiting](../lib/rate-limit.js#L8), authentication or provider initialization. Verify zero calls to each dependency with dummy keys present. |

Development skips database-backed rate limiting. To repeat the route check, use Jest in its test environment with the real rate limiter, a mock database connection and counter, a mocked authentication rejection and mocked model functions. Set the proposed mode and a dummy Groq key before loading the handlers. Call each handler with a synthetic request and compare call counts and order. No model function ran in these three checks.

## Integration and artwork inventory

The checkout contained 36 pages and 55 API route files. The full interview uses MongoDB for sessions and usage. [Evaluation](../services/langchain.js#L258) can invoke Groq before its fallback. Source review also identified transcription, OAuth, mail, Cloudinary, payments, Calendar and Meet, notification polling and the database health check. The [integration inventory](redesign-plan.md#before-using-any-external-service) links to these paths. No live provider, payment, account or database was used.

For the portfolio, use a self-drawn waveform and annotated answer card with a text-only fallback. The generated WebPs and their prompts were removed on 22 December 2026 and remain in the Git history. Reuse, adaptation, public display and attribution terms remain unverified. No editable 3D model was found. The installed Bricolage Grotesque and DM Sans packages include the SIL Open Font License 1.1. Retain those license files.

## Verification record

Windows build 26300 x64 · Node 22.24.0 · npm 11.19.1 · Next.js 16.5.3 · React 19.2.4 · Chrome 159.0.8154.110 headless · Playwright Core 1.66.1.

| Check | Result |
| --- | --- |
| `npm ci --no-audit --no-fund --prefer-offline` in a clean local clone | 838 packages installed, lockfile unchanged. npm reported ESLint peer conflicts, two deprecations and an install-script warning for `@parcel/watcher`. |
| `npm run lint` | Passed with eight image warnings and one navigation warning. |
| `npm test -- --runInBand` | 21 suites and 170 tests passed. The three temporary route probes ran separately. |
| `npm run build` | Passed with five ambiguous Tailwind utilities and an empty build cache warning. |
| Browser walkthrough in development and production | All six answers and reset worked on both entry points. The development network check failed on the two blocked script requests. |

## Test boundaries

The clone excluded local environment files and inherited provider credentials. After dependency setup, npm ran offline with Next.js telemetry disabled. A Node guard intercepted network calls. Control probes confirmed it rejected a test host and local MongoDB. It logged no further blocked attempts. Browser interception separately blocked requests outside the local server.

Each anchor used a fresh browser context. The `/#demo` run mocked account endpoints. The `/#how-it-works` run exercised local account endpoints. These application-level checks covered one machine. A second checkout, a machine-wide offline run and the future guest journey remain unverified. The one-off probes and raw logs are outside the repository.
