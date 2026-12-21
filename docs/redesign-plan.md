# PrepEdge redesign plan · ₹0 portfolio prototype

**Practice → feedback → retry → comparison.** For a first-job portfolio, give the reviewer one memorable task. Let them improve an interview answer, see exactly what changed and inspect how the feedback was produced. Aim for a first comparison in 60 seconds without signing in, then offer a complete three-question round.

**Status — P0 baseline complete.** The [baseline report](redesign-baseline.md) records the clean install, tests, browser walkthrough and blocked external requests. P1–P6 remain proposed. The [deferred product plan](#deferred-product-and-design-reference) preserves the earlier design and engineering work. Its payment checks, rollout, timelines and spending assumptions are outside this prototype.

**Budget — ₹0 incremental cash.** Assume an existing computer, connection and development tools. Count development, testing, troubleshooting and DIY art as time. No paid calls, subscriptions, upgrades, hardware purchases, custom domain, commissioned assets or trial that can turn into a bill. Local operation is the deliverable. Any publication, integration or model download would be a separate future decision.

[Evidence](#what-exists-today) · [Walkthrough](#one-minute-walkthrough) · [Architecture](#provider-free-architecture) · [Local setup](#reproducing-the-local-demo) · [Art](#design-without-art-spend) · [Phases](#delivery-plan) · [Tests](#acceptance-tests) · [AI and voice](#optional-ai-and-voice) · [Cost checks](#before-using-any-external-service)

## What exists today

Source review at `58236c2` found 36 pages and 55 API route files. The [P0 checks](redesign-baseline.md#verification-record) covered a clean local install, the existing test suite and the homepage sample. Live integrations remain unverified.

| Area | Evidence in this checkout | Gap for the portfolio |
| --- | --- | --- |
| Guided sample | [InteractiveDemo](../components/landing/InteractiveDemo.jsx) has behavioral, technical and system design questions, two authored answers per topic, fixed scores and tips. [Component tests](../__tests__/landing.test.js) exercise selection and reset. | The sample shows one selection at a time. It does not retain a pair of typed answers. |
| Page and session | [Home](../app/page.js) uses [a visitor lookup](../components/landing/Navbar.jsx) at `/api/users/me`. The [root layout](../app/layout.js) forces dynamic rendering and mounts Vercel Analytics and Speed Insights. [Providers](../app/providers.js) wraps pages in a session provider. | The sample data is local. The browser recorded session lookups and blocked external scripts. A static export of the whole app is unproven. |
| Real interview | [Start](../app/api/interviews/start/route.js) requires a verified account, reads matching MongoDB questions, generates missing ones, creates a session and increments usage. [Answer](../app/api/interviews/answer/route.js) evaluates and writes one slot per question. [Completion](../app/api/interviews/complete/route.js) computes a summary. The [interview UI](../app/dashboard/interview/page.js) includes text report download. | Repeating the write can replace the original. Revision history, concurrent starts and recovery after interruption need separate verification. |
| Feedback | [LangChain service](../services/langchain.js) invokes Groq for generation, evaluation, resume analysis, coaching and study plans. It has error fallbacks. Evaluation heuristics include length, keywords and example phrases. | The fallback can run after an external request has already been made. [Summaries](../lib/models.js) average answered items without filtering by evaluator source. A [mocked fallback test](../__tests__/langchain.test.js) cannot establish offline operation. |
| App limits | [Plan definitions](../lib/plans.js) specify five interviews and three resume analyses per month and ten coach messages per day on Free. The older [architecture table](ARCHITECTURE.md) differs. [Route limits](../lib/api.js) use IP keys and [skip development](../lib/rate-limit.js). | Student quotas do not bound total provider spend. No credits, upgrades or usage writes in the guest demo. |

## One-minute walkthrough

Use the existing slow database query prompt. The following is a **proposed demo script** with fictional input. Keep a visible **Portfolio demo** badge. In the default mode say “Use a fictional example. Answers stay in this tab and disappear on refresh.” Update that message if recovery is enabled.

| Time | What the reviewer does | What the interface should show |
| --- | --- | --- |
| 0–10 s | Open `/portfolio`, choose Technical and select **Type my answer**. | “How would you speed up a slow database query?” Offer **Use an example** for a faster tour. Let the reviewer compare the two authored responses and label their feedback **Simulated example**. |
| 10–25 s | Enter “I’d add an index.” and submit. | **Rule-based estimate**. Highlight “index” and give one useful action — “How would you check whether the index helped?” |
| 25–45 s | Choose **Try again** and write “I’d inspect the query plan, test an index and compare latency and write costs.” | Keep the original visible. Compare the two answers under the same rubric. Highlight “compare latency” as newly mentioned evidence. |
| 45–60 s | Inspect **Why this feedback?** and choose **Continue** or **Reset demo**. | Explain the matching rule and its limits. Offer the other two questions, a local text report and a clean restart. |

**What to explain in the interview.** Show the input, the rule, the two preserved attempts and a test that catches overwriting. Demonstrate a reload or unavailable optional service. A reviewer should be able to name the improvement and tell whether a model was involved. Record the time and outcome during a voluntary walkthrough with fictional answers. Do not infer skill gains or seven-day retention from this exercise.

## Provider-free architecture

**Proposed decision.** Reuse the Next.js and React interface. Keep the guest round in the browser so it is repeatable without network latency or a database. This gives up cross-device history and server-verified results. A proposed server setting `PREPEDGE_MODE=portfolio` selects the isolated shell. **Neither that setting nor `/portfolio` exists today.** The new entry must show the effective mode and reject missing or invalid settings before mounting the normal session shell. A URL parameter must never enable a provider or grant access to a real account.

1. **Isolate the entry point.** Keep `/#demo` and `/#how-it-works` as entry points to the same sample. In portfolio mode render only the guest shell, bundled assets and local controls. Exclude session lookups, third-party scripts, analytics, remote images, prefetches into account pages and notification polling. Reject requests to real data and integration routes before authentication, database access or provider initialization. Test this even with dummy keys present. Leave normal sign-in, authorization, records and other workspaces intact outside this mode.
2. **Separate examples from evaluation.** Bundle three reviewed prompts with stable IDs, paired examples, rubric versions and specific tips. A pure function takes the prompt, rubric and typed answer and returns a matched phrase, one next step and a source label. Reuse suitable heuristics without importing server-only LangChain code into the browser. No API key, database, email, model or seed required.
3. **Make the reasoning inspectable.** For the technical example, look for a diagnostic step, a proposed change and a measurement. Match “compare latency” as a measurement cue. Show **Mentioned** or **No matching phrase found**. Synonyms can be missed and keyword stuffing can fool the rule. Never claim technical correctness, confidence, employability or a real AI score. Keep authored numbers exclusive to labeled examples.
4. **Preserve both attempts.** Move from draft → feedback → rewrite → comparison → round summary. Key attempts by round, question and attempt ID. Keep original and rewrite separate, including text, source, rubric version and evidence. A resubmission after failure reuses the attempt ID. Only **Try again** creates a rewrite. Compare like sources and rubric versions only. Otherwise show both texts and explain why no change was calculated. Skips and unavailable results stay unscored. The summary and text report show both attempts, source labels, matched phrases and one next exercise.
5. **Keep data local.** Default to memory with a visible refresh warning. Offer opt-in tab recovery for fictional text using one versioned session-storage key. On reload offer **Resume** or **Discard**. Clear the key on discard, reset or an explicit **End session**, with a chance to export first. Explain that browsers can restore tabs. A local text download is user-initiated and remains on disk after reset. No account history, employer snapshots, logging of answers or cross-device sync.

Keep the [existing database-backed flow](../lib/db.js) available as a separate engineering walkthrough. A later local MongoDB exercise could test owner-scoped reports and recovery with isolated synthetic fixtures and intercepted mail. It adds setup and cleanup work. It is outside the minimum demonstration and must never point at existing user data.

## Reproducing the local demo

**Future runbook for a reviewer.** Validate these steps from a fresh checkout once the portfolio path exists. The [README](../README.md) describes the current full application. Today `npm run dev` and `/#demo` are the documented starting point for the sample, with no verified provider-free guarantee. The [package scripts](../package.json) reference `lib/seed.js` and `lib/seed-demo.js`, both absent at review. Do not depend on them.

1. Record the exact Git revision, OS, browser, Node 22 patch and npm version that pass. Work from the directory containing [package.json](../package.json) and the [lockfile](../package-lock.json). Use a clean checkout and shell without inherited credentials, existing `.env` files or a signed-in browser session. Leave the developer’s normal environment alone.
2. Plan for one dependency restore from the lockfile. `npm ci` can require registry access or a populated cache. The offline claim begins after dependencies are available. If installation fails, record the missing dependency or tool version. Keep the lockfile unchanged and stop before startup.
3. Once the proposed mode check exists, run these PowerShell commands one at a time. Stop on any error. After `npm ci`, block external traffic while allowing loopback. Keep that restriction in place for development, testing and the built app.

```powershell
node --version
npm --version
git rev-parse HEAD
$env:NEXT_TELEMETRY_DISABLED = "1"
$env:PREPEDGE_MODE = "portfolio"
npm ci --no-audit --no-fund
npm run dev -- --hostname 127.0.0.1
```

4. Open [the proposed local entry](http://127.0.0.1:3000/portfolio). Expect the guest badge and three topics without sign-in or permission prompts. Run the walkthrough, complete the round and reset. Stop the server with Ctrl+C. Use the same shell for the existing lint, Jest, build and start scripts.

```powershell
npm run lint
npm test -- --runInBand
npm run build
npm run start -- --hostname 127.0.0.1
```

5. Repeat the demo against the built app. Stop it with Ctrl+C. Reproduce the steps in a second clean checkout and record any differences. If port 3000 is busy, stop the conflicting process only if it is your own demo or wait until the port is free. If you see sign-in, a database error or a remote request, stop and diagnose the mode boundary. Adding provider credentials would invalidate this test.

Plan to inspect browser network traffic and add a server-side request guard that fails the test on any attempted external call. Check database and provider mocks for zero calls. [Jest setup](../jest.setup.js) mocks fetch, so green unit tests alone cannot prove isolation. [Health](../app/api/health/route.js) checks MongoDB and [admin settings](../app/api/admin/settings/route.js) checks configuration presence. Neither verifies the guest journey.

## Design without art spend

Keep **The Interview Studio** direction, violet accents, the speech-wave mark, bundled Bricolage Grotesque and DM Sans, and both themes. Put the question and action first. During comparison, align the same criterion across the two answers, stack original above rewrite on phones and pair highlighting with text labels. Keep the character out of the writing area.

- **If rights permit**, retain the glasses, violet hoodie and headset from the [current preview](../components/landing/InterviewPreview.jsx). Use the [existing WebP](../public/landing/interview-coach.webp) as a static welcome image. [Artwork notes](illustrations.md) describe its origin. Verify ownership, adaptation, public display and attribution before reuse. No editable 3D model was identified.
- **If rights are unclear**, draw an original, simple SVG study companion with a different silhouette or use a self-drawn waveform and annotated answer card. Keep editable sources and license notes. Use a text-only layout if the image fails. No external artwork requests, paid assets or stock subscriptions.
- **Later only**, consider a DIY still render with existing equipment and appropriately licensed free tools. Rigging, extra poses, live 3D and WebGL stay deferred. Accept the design at 375px and desktop with images unavailable and motion reduced.

## Delivery plan

The estimates below assume one developer familiar with the code. P0 established current behavior. Each remaining phase has an exit check that supplies evidence for the next phase.

| Phase | Depends on | Work and exit check | Developer-days |
| --- | --- | --- | ---: |
| [P0 · Establish baseline](redesign-baseline.md) · Complete | Clean checkout | Tested the existing demo with mocks and outbound traffic blocked. Recorded tooling, failures and asset rights. Selected the DIY waveform. | 1–2 |
| P1 · Isolate guest mode | P0 | Add the mode check, local fixtures and guest shell. Reach the sample without secrets or a database. Prove zero provider attempts. | 2–3 |
| P2 · Build the loop | P1 | Deliver one typed question through comparison first, then all three topics. Verify the script and unchanged-answer case against hand-written expected results. | 4–6 |
| P3 · Recover and report | P2 | Handle interruption, duplicate submission, opt-in resume, reset and export. Match the downloaded report to both visible attempts. | 2–3 |
| P4 · Polish the experience | P0, P2 | Apply the character or DIY treatment, focus order, responsive comparison and source labels. Remove placeholder testimonials, pricing prompts and dead links from the guest surface. | 2–3 |
| P5 · Verify | P3, P4 | Run the acceptance matrix, lint, Jest, build and local built-app walkthrough. Record failures and rerun fixes. Check ordinary mode with mocked integrations for regressions. | 2–3 |
| P6 · Prepare the interview | P5 | Ask a new reviewer to follow the setup. Package the verified steps, a 60-second walkthrough, a screenshot of the comparison, architecture trade-offs, test results and limitations. | 1–2 |
| **Core estimate** | | **Approximately 3–5 full-time weeks at five days a week** | **14–22** |

Revisit the estimates using the P0 findings before starting P1. These are provisional effort ranges, excluding learning time, major environment repairs, new 3D artwork, optional experiments and hosting. If time is short, finish one excellent question with comparison, source disclosure, reset and a tested local run before expanding. State the reduced scope in the walkthrough.

## Acceptance tests

These are **planned checks**, with no pass results claimed. Extend the [landing tests](../__tests__/landing.test.js), [student tests](../__tests__/student-dashboard.test.js) and [evaluator tests](../__tests__/langchain.test.js) where useful. Use synthetic data and mocked provider responses.

| Scenario | Required observation |
| --- | --- |
| Offline repeatability | Clean and built runs work with no secrets, database or internet after setup. Missing or invalid mode settings block the guest entry with setup guidance. Dummy provider keys do not switch modes. Direct integration requests are rejected without side effects. |
| Honest feedback | The script identifies a new measurement cue. An unchanged answer shows no change. A weaker rewrite can lose a cue. Empty input asks for text, a skip offers the next question, and all-skipped rounds show no score. Switching from a fixed example to typing starts a separate attempt with the correct label. |
| State integrity | Double-click submit, interrupt evaluation, retry and navigate back. Keep the draft and one immutable original. A late result cannot replace another question. Changing source or rubric disables the change summary. |
| Recovery and privacy | Test reload with recovery on and off, blocked storage, a corrupt draft and a failed download. Offer safe discard or an in-memory retry with a warning. Reset removes only demo data. Confirm no answer appears in URLs, analytics or logs. |
| Accessible presentation | Complete the loop by keyboard and on a phone. Check 320px through desktop, both themes, visible focus, screen-reader feedback, 200% zoom, reduced motion and missing images. Verify text contrast and compare without relying on color. |
| Portfolio proof | A new reviewer reaches the comparison, explains the evidence and identifies the feedback source. Record observed time against the 60-second target, test environment, expected and actual results, and any unresolved issue. |

A reproducible failure, leaked input or unexpected external request blocks a claim that the affected path works. Show the limitation and keep unverified options disabled. Never present mock data, test fixtures or design targets as user results.

## Optional AI and voice

Keep the current integrations in the full application. Evaluate extensions individually **after P5** in a separate, explicit experiment. Never silently activate a provider, retry for a fee, or send data off-device when a local option fails. Plain typing and the rule-based path must remain available. Allow roughly 1–3 developer-days per feasibility experiment, then decide whether integration is worth estimating.

| Option | What to try and why | What must be proved before showing it |
| --- | --- | --- |
| Local AI | A locally runnable model behind a separate evaluator could give richer advice without an inference bill. No local model adapter was established in [the current service](../services/langchain.js). | Verify model and runtime licenses, download size, RAM, disk, CPU/GPU and cold-start latency on the actual laptop. Compare factual errors, repeated outputs and response times on the same fictional fixtures. Label **Local model** with model and rubric versions. |
| Free-quota AI | The Groq client defaults to `openai/gpt-oss-120b` unless configured otherwise. Hosted evaluation could demonstrate API integration. Each eligible answer and evaluated rewrite can consume another request. | Pass the cost check below first. Use a server-only key, explicit consent, bounded input and output and a hard request budget across the demo. Verify model availability, data handling and latency. Label **Hosted AI** with provider and model. On timeout, HTTP 429, quota exhaustion or malformed output, preserve the draft and offer a labeled rule-based estimate. |
| Local voice | Start with optional record-and-playback in memory. It can demonstrate speaking practice without transcription. Later evaluate on-device speech recognition or a local Whisper runtime. | Check permission, browser, codec, language, model license, hardware, accuracy and actual offline processing. The [current browser recognition branch](../app/dashboard/interview/page.js) is used when media capture is missing. Its presence does not establish on-device processing. |
| Free-quota transcription | The usual recording path sends audio to [Groq Whisper](../app/api/interviews/transcribe/route.js). The route requires a key, checks a 25 MiB audio limit and defaults to 20 requests per IP per hour. | Verify audio-second quotas, host request limits, timeout and retention separately. The app limit gives no delivery guarantee. With explicit consent, allow review and editing before submit. Never auto-upload a local recording. |

For any voice option, request microphone access only on demand. Show when recording is active. Release tracks on stop, cancellation or exit, discard audio after use and ignore late transcripts. Test denial, silence, unsupported formats, oversized input and lost connectivity. Never erase typed text. Do not infer personality or employability from speech.

## Before using any external service

**Default decision — stay local.** No vendor allowance is necessary for the core. Before any future service use, review the official terms and actual account settings. Record the date, plan, permitted portfolio use, regional restrictions, exact quotas and reset windows, other projects sharing them, card or billing requirements, trial expiry, auto-upgrade, overages and suspension behavior. Check data retention, deletion, logs and who receives input. Published figures can change and this review establishes no account entitlements.

Proceed only with a verified zero-cash path that cannot bill on exhaustion. Skip card-backed trials, chargeable add-ons and ambiguous terms. A budget alert alone cannot enforce ₹0. If eligibility or a hard stop cannot be confirmed without signing up, leave the option off. Test quota exhaustion using mocks first.

| Exposure | Decision and evidence to check later |
| --- | --- |
| Public sharing | Prefer a local walkthrough or recorded clip with fictional data. For a small reviewer pilot, consider a separate static guest bundle with a provider subdomain and no backend, secrets or personal data. Confirm [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) and [static versus function usage](https://developers.cloudflare.com/pages/functions/pricing/), or [Vercel Hobby allowances](https://vercel.com/docs/plans/hobby) and [eligibility](https://vercel.com/legal/terms). Check builds, transfer, requests, logs and analytics. Keep a local copy for outages. No deployment is part of this plan. |
| Hosting and automation | [Vercel configuration](../vercel.json) sets 30-second limits on several AI routes. Check [upload and runtime limits](https://vercel.com/docs/functions/limitations), CI minutes and automatic deployments before publishing. The [README](../README.md) describes a Git integration on `main`. [CI](../.github/workflows/ci.yml) checks deployment status. A connected push can have external effects. |
| AI and audio | Verify [Groq limits](https://console.groq.com/docs/rate-limits) per model and organization for requests, tokens and audio seconds. Count retries and other features using the same key. Three typed answers plus one evaluated rewrite can mean four evaluations before question generation or retries. |
| Data and accounts | Avoid [Atlas](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) storage, connection, transfer, idle-pause and backup constraints by using guest fixtures. [Registration](../app/api/auth/register/route.js) requires [Resend or Gmail](../lib/email.js). Defer email, password recovery, contact forms and [Google/GitHub sign-in](../lib/auth-options.js). Check sender verification, domain ownership, sending limits and OAuth permissions if revisited. |
| Personal content | Defer resume uploads, profile photos, AI coach memory and study plans. [Resume analysis](../app/api/resume/analyze/route.js) saves up to 5,000 extracted characters. [Photo upload](../app/api/users/profile-photo/route.js) tries Cloudinary and can fall back to public disk storage. Use initials, fictional resumes and authored examples. Confirm storage, delivery and transformation quotas and reconcile [privacy claims](../app/privacy/page.js) with actual retention before handling real data. |
| Payments and roles | Keep [subscription orders](../app/api/subscriptions/order/route.js), [paid bookings](../app/api/razorpay/order/route.js), [Calendar and Meet](../lib/calendar.js), hiring, community and admin operations out of the guest run. Use labeled fictional screenshots for breadth. The Razorpay booking mock needs development mode and both payment keys absent. Subscription orders still require credentials. A mock cannot establish real payment handling. No live checkout, mail, invitations or score sharing. |

### Outstanding evidence

- Can a fresh reviewer run the locked dependencies, dev server, tests and built app without hidden configuration or outbound attempts after setup?
- Do the rules explain a useful improvement on unfamiliar wording? Can a reviewer distinguish examples, estimates and any optional model output?
- Are the art rights documented, and does the comparison work on the target phone, keyboard and screen reader?
- Can any optional model or voice path meet the laptop, privacy, reliability and cash constraints? Which limits and billing terms apply to a specific account at that time?

## Deferred product and design reference

The following earlier roadmap is retained for context. Its phase numbers, gates, estimates and review checklist apply only if the broader product is revisited. **P0–P6 above are the active portfolio proposal.** Retain the existing application and records. The full payment, credit and score investigations remain relevant before relying on those flows with real users.

<details>
<summary>Earlier roadmap — product decisions, full design brief, phases 0–10, infrastructure and historical estimates</summary>

PrepEdge should make **practice → feedback → retry** the core of every interview. A student answers a question, sees one specific way to improve, then tries the same question again and compares both answers. Visitors can try a short example before signing up. The redesigned 3D candidate welcomes them into the studio, then steps back during focused practice.

**Primary outcome.** Track the share of students who save a revision within seven days of viewing feedback on their first answer. Review paired answers against the same rubric to check whether the targeted skill improved.

Start by checking whether payments, interview credits, saved answers and scores survive failures. Fix confirmed problems before relying on those flows in the new interface. Keep existing accounts, routes and records accessible throughout the redesign.

**Deferred scope.** This earlier product plan describes a separate commercial-scale effort. Its proposals, monitoring targets, cost examples and review questions are historical context. They carry no implementation, purchasing or release approval.

[Decisions](#decisions-for-approval) · [Phases and effort](#phase-summary) · [Verification](#how-to-verify-each-phase) · [Detailed plan](#implementation-phases) · [Technology](#technology-decisions) · [Budget](#budget-and-scope-boundaries) · [Review checklist](#review-checklist)

### Decisions for approval

| Pending decision | Recommendation | Decide before |
| --- | --- | --- |
| First authorization and owners | Start with phase 0 only. Name owners for payment exceptions, interview recovery, evaluation quality and release decisions. | Any implementation |
| Paid bookings and access | Choose a slot hold period and late-payment, decline, refund and escalation rules. Resolve Elite booking eligibility and the 20% discount, upgrade carryover, advanced analytics and priority support claims. | [0A](#phase-0a--verify-payment-reaches-a-booking) |
| Credit and retry policy | Charge once per successfully created round. Include recovery, technical retries and one deliberate rewrite per question. Explain the cost of a new round separately. | [0B](#phase-0b--protect-credits-saved-answers-and-recovery) |
| Score integrity and consent | Count the first eligible evaluation per question in the round. Keep practice revisions separate. Decide how to treat legacy scores, re-evaluations and previously shared snapshots. | [0C](#phase-0c--verify-score-provenance-and-integrity) |
| Creative and brand treatment | Use **The Interview Studio** with annotated answers, the recognizable candidate, a refined speech-wave mark, violet, existing fonts and both themes. Approve poses, rights and production budget separately. | [1](#phase-1--redesign-the-candidate-and-build-the-shared-design-system) |
| Product claims and privacy | Confirm retention and deletion rules, AI disclosures and measurement consent. Replace placeholder endorsements with labeled examples. | Before collecting data or publishing claims |
| Additional features | Decide on resume history, role-aware notifications and resource moderation individually. Review the optional interactive hero after the core loop works. | Relevant phase |

### Phase summary

The phase numbers preserve the existing page groups. Follow the review order below. Validate the homepage and a real three-question round together before expanding the redesign. Use existing test accounts for that review. Phase 3 then connects new users to the same experience.

| Phase | Deliverable | Developer-days |
| --- | --- | ---: |
| [0](#phase-0--establish-evidence-and-operating-rules) | Baselines, test environment, evidence and decisions | 4–6 |
| [0A](#phase-0a--verify-payment-reaches-a-booking) | Payment-to-booking verification, reconciliation and conditional fixes | 6–10 |
| [0B](#phase-0b--protect-credits-saved-answers-and-recovery) | Credit and answer recovery checks, plus any confirmed fixes | 6–10 |
| [0C](#phase-0c--verify-score-provenance-and-integrity) | Evaluation provenance, score integrity and conditional fixes | 4–7 |
| [1](#phase-1--redesign-the-candidate-and-build-the-shared-design-system) | Shared design system, character art direction and navigation | 6–9 |
| [2](#phase-2--demonstrate-the-product-on-the-public-website) | Public pages and guided sample retry | 7–10 |
| [4](#phase-4--practice-feedback-and-retry) | Real interview, feedback, rewrite and comparison | 11–16 |
| [3](#phase-3--simplify-authentication-onboarding-and-email) | Authentication, onboarding and transactional messages | 4–6 |
| [5](#phase-5--connect-the-student-dashboard-to-progress) | Progress, history and targeted practice | 6–9 |
| [6](#phase-6--improve-resume-analysis-coaching-and-study-plans) | Resume, coaching and study plans | 5–8 |
| [7](#phase-7--connect-expert-bookings-and-interviewer-schedules) | Expert and interviewer experience | 6–9 |
| [8](#phase-8--simplify-hiring-and-protect-applicant-choice) | Hiring and applicant controls | 4–6 |
| [9](#phase-9--complete-administration-community-and-account-tools) | Administration, community, account and billing | 6–9 |
| [2A](#phase-2a--optional-interactive-character-hero), optional | Interactive character hero after the core review | +6–10 |
| [10](#phase-10--validate-the-complete-product) | Cross-product validation and release rehearsal | 5–8 |
| **Base scope without 2A** | **Includes 20–33 days for phases 0–0C** | **80–123** |
| **Including optional 2A** | **Subject to the same final release checks** | **86–133** |

[Earlier assumptions and separate art estimates](#budget-and-scope-boundaries) explain the historical ranges. Do not add them to P0–P6.

### How to verify each phase

The source review at `58236c2` included test code. It identified 36 pages, 55 API route files, four workspaces and eight admin views. **The failure scenarios below are hypotheses.** This review did not reproduce production incidents or establish traffic, failure rates, provider settings, service capacity or delivery guarantees.

1. **Verify before changing behavior.** Use synthetic accounts, isolated database fixtures, intercepted messages and sandbox or simulated provider events. Record the build, steps, expected result, observed result and evidence. Classify each risk as reproduced, not reproduced under stated conditions, or unresolved. An untested path stays open.
2. **Gate the next dependent phase.** For a reproduced issue, agree on the rule, get approval for the fix, capture a failing test and rerun it after remediation. Keep regression coverage when the current behavior passes. Hold affected work if a critical case remains unresolved. Independent design exploration can continue if authorized.
3. **Test the monitor too.** In each phase, name an owner, exercise a success and a failure, verify the signal and rehearse recovery. Use opaque request or operation IDs. Exclude answers, audio, resume text, personal details and payment payloads from telemetry. Separate synthetic results from field measurements.
4. **Review outcomes.** Treat thresholds as proposed starting points. Record counts, denominators and time windows. Investigate any duplicate charge, missing acknowledged answer, unexplained payment or unauthorized score disclosure immediately. Review other trends weekly after an approved release. Set alert thresholds against the baseline before rollout.

### Implementation phases

#### Phase 0 — Establish evidence and operating rules

**Goal.** Make the highest-risk journeys reproducible before design or backend decisions depend on them.

- Map registration, permissions, student practice, booking, hiring and subscription flows on desktop, tablet and phone. Capture loading, empty, error and recovery states for each role.
- Extend the [existing suites](../__tests__/) and [CI checks](../.github/workflows/ci.yml). Use Jest and database integration tests for state changes. Propose Playwright and axe for browser and accessibility coverage. Keep a manual keyboard, screen-reader and real-device pass.
- Trace [resume storage](../app/api/resume/analyze/route.js), access and deletion. Check the purpose of storing up to 5,000 extracted characters. Inventory public claims, test-mode access and what the [health endpoint](../app/api/health/route.js), [logger](../lib/logger.js) and [analytics](../app/layout.js) can actually detect.

**Dependencies and risk.** Obtain test-environment approval and assign product and engineering owners. Mocked handler tests can miss gaps between browser, provider and database.

**Test gate.** Each role has a repeatable baseline. Each 0A–0C scenario has an owner, fixture, expected state and recovery procedure. Document unavailable test access and hold dependent claims.

**Monitoring.** Trace one synthetic checkout and one interview end to end. Record missing signals, baseline latency and completion counts. Verify redaction and delivery of a test alert.

#### Phase 0A — Verify payment reaches a booking

**Goal.** Give every captured payment one traceable outcome, even when the student closes checkout.

**Evidence and hypothesis.** The [order handler](../app/api/razorpay/order/route.js) returns an order. The [browser callback](../app/dashboard/book/page.js) requests [booking creation](../app/api/bookings/create/route.js) after payment. The [webhook](../app/api/razorpay/webhook/route.js) looks for a `pending_payment` booking and can acknowledge a caught error. Verify whether an interrupted callback or competing slot claim can leave money received without a recoverable booking. The [mocked update test](../__tests__/interviewer-bookings-api.test.js) alone cannot establish that the pending record exists.

**Proposed fix if confirmed.** Save an order linked to the account, expert, service, slot, amount and currency before opening checkout. Hold the slot until expiry or route conflicts to an explicit exception. Make callback and verified webhook use one repeat-safe transition. Persist verified events before acknowledging them, reconcile missed events and let support resolve exceptions without another payment. Keep payment separate from interviewer confirmation.

**Dependencies and risk.** Use phase 0 fixtures and verified test events. Agree on late captures and refund ownership. Compare [Elite benefits](../lib/plans.js) with the charged price. Check [upgrade wording](../app/pricing/page.js) against [verification](../app/api/subscriptions/verify/route.js) and webhook handling. Test interrupted entitlement writes, renewals, plan changes and refunds before publishing benefits.

**Test gate.** In test mode, close the browser after capture, race two buyers, expire a hold, interrupt a write and replay duplicate or reordered events. Reject mismatched account, order or amount. Every capture maps to one paid booking or one visible, assigned exception. Each slot has at most one paid booking. Recovery never reopens a declined booking or grants access twice.

**Monitoring.** Reconcile distinct provider captures against bookings and exceptions. Track unmatched count, duplicate fulfillment, exception age and payment-to-booking time. Alert the payments owner on any mismatch and rehearse closing a case.

#### Phase 0B — Protect credits, saved answers and recovery

**Goal.** One intended round consumes one credit. Students can recover every acknowledged answer and finish without resubmitting it.

**Evidence and hypothesis.** [Start](../app/api/interviews/start/route.js) checks usage, creates a session and increments usage in separate steps. [Answer](../app/api/interviews/answer/route.js) and [completion](../app/api/interviews/complete/route.js) are separate requests. The [client](../app/dashboard/interview/page.js) searches for an unanswered question on resume and can enter the results view without checking for a summary. Check whether concurrent starts, a lost response or a failed finish after the last save can cause double spending, missing evaluations or an empty result. The [React test](../__tests__/student-dashboard.test.js) covers repeated effects.

**Proposed fixes if confirmed**

- Give each start a stable request ID scoped to the student. Reserve the final credit and create the session atomically or make partial writes recoverable. Repeat requests return the original session.
- Acknowledge a save only after persistence. Identify each attempt by session, question and revision. Deduplicate network retries, reject stale writes and preserve intentional revisions separately. Show draft, saving, saved and failed states.
- Rebuild answers and feedback by question index from the [owner-scoped report](../app/api/report/route.js). If all answers are saved, retry completion alone. Require a valid summary before showing results and apply statistics once.

**Dependencies and risk.** Use phase 0 fixtures. Agree on discard, draft retention, included retries and failed-start refunds. A local draft may be lost on refresh unless storage is separately approved. Explain that boundary.

**Test gate.** Race two tabs for the last credit. Drop start and save responses, reload mid-round, submit twice, interrupt final completion and retry. Verify one session and debit per successful start, no debit for an unrecoverable failed start, exact saved text and feedback after reload, one statistics update, matching export and rejection of another account's report request.

**Monitoring.** Reconcile debits against unique starts. Compare acknowledged saves with retrievable attempts. Measure recovery success per attempt, stuck completions and duplicate statistics updates. Target zero unexplained debits and 100% retrieval of acknowledged saves in recovery tests.

#### Phase 0C — Verify score provenance and integrity

**Goal.** Students can tell how an answer was evaluated and which scores count toward progress or sharing.

**Evidence and hypothesis.** The [evaluator](../services/langchain.js) identifies rule-based fallback results. [Session summaries](../lib/models.js), [progress](../lib/student-progress.js) and [application averages](../lib/application-score.js) use different inputs. The [live panel](../app/dashboard/interview/page.js) reads the problem-solving field for a communication label. Verify whether fallback estimates, all-skipped rounds or mismatched dimensions distort results across views.

**Recommended policy and fixes if confirmed**

| Source or state | Display and eligibility |
| --- | --- |
| Valid AI evaluation, including a measured zero | Record source, model, rubric version, question, attempt and time. Count the first eligible evaluation of the original answer to each question. |
| Rule-based fallback | Label as an estimate, show actionable guidance and offer re-evaluation without a new interview credit. Exclude estimates from measured averages. |
| Skipped, unavailable or unknown legacy source | Label each state explicitly. Show no measured score if none qualify. Preserve historical records pending an approved policy. |
| Deliberate rewrite | Preserve both versions. Show change only for comparable evaluations under the same rubric. Keep revisions separate from the original round and employer snapshot. |

**Dependencies and risk.** Use the attempt history from 0B. Agree on four skill definitions, eligibility, consent and historical handling. Use a shared calculation for live feedback, summary, export, analytics, coaching and opted-in employer scores. Avoid silently rewriting past shares.

**Test gate.** Force evaluator timeout and recovery. Check a known zero, short answer, skipped round, mixed sources, legacy records and a rewrite against hand-scored fixtures. Verify each dimension, denominator, label and export across surfaces. Re-evaluation counts once. No ineligible score contributes to an employer snapshot.

**Monitoring.** Track fallback share of evaluation attempts, unknown sources, re-evaluation recovery, p95 latency and differences between displayed and recomputed totals. Investigate any ineligible shared score. Review a synthetic rubric sample after model changes.

#### Phase 1 — Redesign the candidate and build the shared design system

**Goal.** Make PrepEdge recognizable through the existing candidate and a consistent interface across roles.

**Character brief.** Redesign the candidate in [the current preview](../components/landing/InterviewPreview.jsx) as a stylized 3D student. Preserve the violet hoodie, glasses and headset. The microphone is a supporting desk prop. Typing and speaking should look equally natural.

- Start with a front and three-quarter sketch, then a posed 3D study and a lit render. Show both shoulders and trace each arm through elbow and wrist. Place one hand on the laptop and the other in an open gesture. Check thumb orientation, distinct left and right hands, finger count and contact shadows in every crop.
- Use a composed studio scene with soft key lighting, a violet rim, tactile materials and a clear silhouette. Pair it with highlighted answer excerpts that show why the revision works. Keep text and controls outside the image.
- Review a desktop hero and 375px phone crop before finishing the model. Produce a focused hero pose, a welcoming pose for authentication and empty states, and a restrained success pose. Supply lightweight crops for setup, social previews and email. Keep active practice free of decorative motion.

**Shared interface**

- Introduce semantic color tokens. Use the following starting palette and verify it on rendered controls.

| Purpose | Light | Dark |
| --- | --- | --- |
| Canvas / surface | `#F8F9FC` / `#FFFFFF` | `#0E1220` / `#171D32` |
| Text / secondary text | `#14182A` / `#505972` | `#F2F4FC` / `#B8BED5` |
| Brand / secondary accent | `#5136CE` / `#006E67` | `#B6A7FF` / `#70DED1` |
| Success / warning | `#13704C` / `#A04219` | `#71D5A1` / `#FDBA74` |
| Error / information | `#B32243` / `#1661B1` | `#FF93A9` / `#89BEFF` |

- Keep Bricolage Grotesque for headings and DM Sans for interface text. Use 16px body text, 14px labels and 30–36px desktop questions. Use tabular numerals for scores and timers.
- Use a 4px spacing scale, 12/8/4-column desktop/tablet/mobile grids, 12px controls, 16px panels and subtle elevation. Prefer 44px touch targets. Use a drawer below 900px and compact spacing below 480px.
- Consolidate overlapping button, card, badge, select, theme and dialog implementations. Standardize field errors, focus, progress, tables, skeletons, retry and empty states.
- Keep button and focus transitions within 80–120ms, dialogs around 200ms and feedback reveals around 300ms. Honor reduced motion by showing the final state immediately.
- Group student navigation into Practice, Progress, Opportunities and Learn. Keep account actions easy to reach. Preserve each role's destinations and the existing theme preference.

**Dependencies.** Phase 0 baseline, permission to adapt the character and a budget decision. Approve the character study before full production. Retain Next.js 16, React 19, Tailwind 3, Radix, Lucide, Framer Motion and Recharts. Start in [design.css](../app/design.css), [workspace.css](../app/workspace.css), [shared UI](../components/ui/) and [DashboardShell](../components/layout/DashboardShell.js).

**Risk and mitigation.** Global CSS can change unrelated pages. Map legacy variables to new tokens first and migrate one feature at a time. Check imports before retiring old components.

**Test gate.** Review recognizable features, hand anatomy, pose, mobile crop and contrast with the owner before final renders. Check a form, dialog, table, chart and drawer in both themes with keyboard, touch and reduced motion. Verify familiar destinations still work on unmigrated pages.

**Monitoring.** Track visual regressions, failed image loads and accessibility failures by component. Check each new pose against the approved study.

#### Phase 2 — Demonstrate the product on the public website

**Goal.** Let visitors experience useful feedback within the first minute.

**Key changes**

- Rebuild `/` around the proposed headline **Make your next answer stronger.** Pair the pre-rendered candidate with “Start practicing free” and “Try a sample interview.” Put copy and actions first on mobile.
- Preserve `/#demo` and `/#how-it-works`. For each of three topics, let visitors choose an answer, see a highlighted passage and one suggestion, then try the second version and compare evidence. Label sample scores as examples. Require no account, payment, recording or live AI call.
- Follow with a practice-to-progress walkthrough, resume and coaching examples, expert and company entry points, plans, FAQ and footer. Retain existing section links and signed-in workspace destinations.
- Present all three plans on `/pricing` using shared data. Show the full annual payment, cycle length, student eligibility and provider errors. Route unresolved claims through phase 0.
- Simplify `/contact`, `/privacy` and `/terms`. Add distinct metadata and social artwork. Review indexing of private pages and the public `/diagrams.html` documentation separately.

**Pricing baseline for review.** The audited plan configuration lists Free at ₹0, Pro at ₹499 for 30 days or ₹4,788 for 365 days, and Elite at ₹999 or ₹9,588 for the same periods. Read these amounts from the shared configuration wherever displayed.

**Dependencies.** Phase 1, approved claims from 0A and 0C, character render, phone poster and [social preview](../app/layout.js). Main files are [app/page.js](../app/page.js), [landing.css](../app/landing.css) and [landing components](../components/landing/).

**Risk and mitigation.** Large artwork can delay the demo. Reserve image dimensions, render essential content immediately and isolate interactive sections.

**Test gate.** A first-time visitor can reach feedback within 60 seconds, retry and explain the change on a phone or by keyboard with WebGL disabled. Check existing anchors, registration roles, payment totals, plain-language recording claims and absence of placeholder endorsements.

**Monitoring.** Measure time to feedback, sample starts reaching comparison, subsequent practice starts and mobile loading performance. Report sample and signed-in journeys separately.

#### Phase 4 — Practice, feedback and retry

**Goal.** A student can improve one answer and explain what changed. Begin with a real three-question round reaching comparison and recovery before expanding other screens.

| Stage of `/dashboard/interview` | Proposed experience |
| --- | --- |
| Setup | Offer resume or confirmed discard first. Show role, skill focus, technical/behavioural/mixed type, difficulty, 3–10 questions, time, credit cost and voice or typing. Use the redesigned candidate only in setup. |
| Practice | Collapse the sidebar. Show one prompt, progress, optional two-minute timer, editable answer, hint, skip and submit. Keep prior answers in a drawer. Distinguish leaving from finishing. Never submit on timeout. |
| Voice | Record → stop → transcribe → edit → submit. Request permission on demand, release tracks on stop or exit, reject late transcripts from earlier questions and preserve typed text on failure. Offer typing on denial. |
| Feedback | Cite a specific phrase, explain the missing evidence and suggest one change. Label the evaluation source. For example, ask the student to explain a trade-off that their solution left out. |
| Retry | Offer **Try this question again** with the same prompt and rubric. Keep the original visible, save the rewrite separately and compare both against the target criterion. A technical retry resumes the same attempt. |
| Results | Lead with one next exercise, then eligible score, grade, four skills and per-question detail. Allow a new round with explicit credit cost, study topics and text report download. |

**Dependencies.** Phases 0B, 0C and 1. Use the [practice request](../components/student/interview-request.js) and [report endpoint](../app/api/report/route.js). Split the [interview page](../app/dashboard/interview/page.js) into setup, active round, answer composer, recorder and scorecard. Keep the composer above the phone keyboard.

**Risk and mitigation.** Block conflicting actions while saving, recording, transcribing or evaluating. Verify actual upload limits and timeouts before promising voice support. Test several students on shared Wi-Fi because the [rate limiter](../lib/api.js) uses an IP key. If legitimate sessions collide, consider account limits with broader IP protection.

**Test gate.** Run the 0B and 0C suites on typed and recorded rounds. Include permission denial, late transcription, network interruption, reload during retry, early finish and all-skipped results. Confirm both attempts survive, the credit count is correct and the export matches the report. In usability tests, ask students to identify the improvement in their own words.

**Monitoring.** Measure completed rounds per start, voice failures per upload, time to feedback, rewrites per feedback view and improvement on the same rubric criterion among comparable pairs. Report sample size and use human review to check whether a higher score reflects a better answer.

#### Phase 3 — Simplify authentication, onboarding and email

**Goal.** Help each account type reach its first useful action.

**Key changes**

- Use a compact form in [AuthLayout](../components/layout/AuthLayout.jsx) for `/login`, `/signup`, `/forgot-password`, `/reset-password` and `/verify-email`. Show actionable expired-link, resend and delivery-failure states. Keep `/auth/callback` concise and recoverable.
- Preserve role-specific registration, student social signup, existing OAuth account roles and the supported return to pricing. Keep email verification distinct from interviewer approval.
- Guide students to a first round, interviewers to profile, service and availability setup, and companies to profile completion and a first listing. Derive onboarding from existing data.
- Use a lightweight crop of the redesigned candidate in [email templates](../lib/email-template.js) and authentication. Verify actual dispatch, plain text, links and expiry for reset, verification, booking request, booking confirmation and application update messages.

**Dependencies.** Phases 1 and 4, approved static artwork and a test inbox. Preserve [authentication](../lib/auth.js), [OAuth](../lib/auth-options.js), [authorization](../lib/middleware.js) and [role routing](../lib/dashboard-path.js).

**Risk and mitigation.** Redirection mistakes can strand users. Trace each message from its trigger to the test inbox. A template alone cannot establish delivery. Use the [delivery approach](#technology-decisions) for confirmed gaps.

**Test gate.** Sign up and sign out for each supported role. Test disabled accounts, invalid links, interrupted callbacks, resend and provider outages. Verify the correct workspace or recovery action, five message types and usable forms with images blocked.

**Monitoring.** Track signup-to-first-action rates by role, redirect errors, verification failures, send failures and age of outstanding messages.

#### Phase 5 — Connect the student dashboard to progress

**Goal.** Help students decide what to practice next and understand the evidence behind the recommendation.

**Key changes**

- **`/dashboard`** — Prioritize resume, first practice or a targeted round for the weakest measured skill. Follow with today's agenda, weekly activity, progress and recent interviews. Use the welcoming character only when a new student needs a starting point.
- **`/dashboard/history`** — Provide paginated session rows, expandable feedback and retake. Label search as applying to the loaded page until broader search is supported.
- **`/dashboard/analytics`** — Lead with a score trend, skill breakdown, weekly practice and role performance. Offer five or ten recent trend points because the current API returns at most ten. Provide readable tables and a single-column phone layout.

**Dependencies.** Phases 0C, 1 and 4. Reuse [student progress](../lib/student-progress.js), [student components](../components/student/) and [analytics data](../app/api/analytics/overview/route.js).

**Risk and mitigation.** Trace the selected skill from the [practice agenda](../components/student/practice-agenda.jsx) through [question selection](../app/api/interviews/start/route.js) and feedback. A displayed focus may have no effect on the exercise. If confirmed, carry the skill into both question selection and evaluation. Offer general practice when evidence is insufficient.

**Test gate.** A new user sees a first action. Returning users can resume or start focused practice. Use contrasting skill fixtures to verify the prompt and feedback change appropriately. Reconcile charts with eligible reports and test filters, saved feedback, retake settings and history after a rewrite.

**Monitoring.** Measure recommended rounds started and completed, seven-day return to practice, mismatched skill assignments and chart-to-report discrepancies.

#### Phase 6 — Improve resume analysis, coaching and study plans

**Goal.** Turn feedback into manageable practice tasks.

**Key changes**

| Route | Key changes |
| --- | --- |
| `/dashboard/resume` | Explain the PDF/TXT and 2 MB limits, storage and target role before upload. Prioritize actionable edits, skill gaps and section feedback. Offer prior analyses through the existing history API if approved. |
| `/dashboard/coach` | Make the conversation primary. Show memory and usage status, confirm memory clearing and keep failed messages available for retry. Separate wording-based practice estimates from interview scores. |
| `/dashboard/study-plan` | Lead with today's work and a seven-day timeline. Explain the Pro or Elite requirement and one completed interview prerequisite. Warn that choosing a new role updates the saved target role. |

**Dependencies.** Phases 0C and 1, approved privacy and retention rules, [resume history](../app/api/resume/history/route.js), [coach](../app/api/users/coach/route.js) and [study plan](../app/api/users/study-plan/route.js) endpoints.

**Risk and mitigation.** Compare resume history and [analytics responses](../app/api/analytics/overview/route.js) for unnecessary raw text. Check whether a generation timeout leaves a changed profile paired with an old plan. If confirmed, limit returned fields and make partial updates recoverable. Distinguish estimates, missing evaluations and eligible scores.

**Test gate.** Exercise invalid PDFs, exhausted quotas, timeouts and retry. Verify ownership, minimal response fields, role changes, memory clearing and plan eligibility. Check that failed generation cannot consume a second credit on recovery.

**Monitoring.** Track failed uploads, fallback and timeout rates by task, repeated debits and coaching recommendations that lead to a practice start.

#### Phase 7 — Connect expert bookings and interviewer schedules

**Goal.** Make the next commitment clear to both sides of a paid session.

**Key changes**

- **Students** — On `/dashboard/book`, guide users through expert, service, IST slot, notes, amount and payment. On `/dashboard/bookings`, separate upcoming sessions, external meeting links, previous notes and ratings.
- **Interviewers** — Lead `/interviewer` with the next session and pending requests. Use `/interviewer/bookings` for accept, decline, meeting links, notes and completion. Present `/interviewer/slots` as a calendar with an accessible list, `/interviewer/services` as a priced catalog and `/interviewer/profile` as a professional preview with approval status.
- Show the booking sequence as payment pending → paid, awaiting interviewer → confirmed → completed. Show distinct states for reconciliation, declined, refund pending, refunded and meeting link pending. Prioritize decisions and joining on phones.

**Dependencies.** Phases 0A, 1 and 3, [interviewer components](../components/interviewer/), [visibility rules](../lib/interviewer-visibility.js), [booking time helpers](../lib/booking-time.js), Razorpay and optional Google Calendar.

**Risk and mitigation.** During reconciliation show the reference, support path and latest status without another payment prompt. Display the server-authoritative amount. Distinguish confirmed events from expected refunds and payouts. Verify [calendar failure recovery](../app/api/bookings/mine/route.js) and actual message dispatch.

**Test gate.** Pending interviewers can prepare their profiles. Only eligible experts appear in the directory. Rerun 0A through both workspaces. Test approval withdrawal, payment failure, confirmation, calendar outage, manual meeting links, decline, completion and rating.

**Monitoring.** Track paid bookings awaiting confirmation, time to meeting link, delivery failures and aging exceptions. Reuse 0A reconciliation alerts.

#### Phase 8 — Simplify hiring and protect applicant choice

**Goal.** Help employers manage applications while keeping students in control of score sharing.

**Key changes**

- **`/company` and `/company/profile`** — Show the hiring funnel, active roles, recent applicants and missing organization details.
- **`/company/jobs`** — Separate drafts, active listings and closed jobs. Preserve private drafts, the 15-day publication window and confirmation before closing.
- **`/company/candidates`** — Use a filterable table and detail drawer. On phones, collapse filters and show the first applicant sooner. Preserve applied, reviewed, shortlisted, interviewed, hired and rejected stages.
- **`/dashboard/jobs`** — Keep job discovery and applications distinct. Explain the recipient, cover note and optional aggregate score snapshot. Allow sharing to be stopped per application.

**Dependencies.** Phases 0C, 1 and 3, [hiring rules](../lib/hiring.js), [score sharing](../lib/application-score.js) and [company components](../components/company/).

**Risk and mitigation.** Score visibility and stage changes affect real people. Keep sharing opt-in, distinguish unshared from zero, exclude transcripts and explain candidate notifications before decisions.

**Test gate.** In a controlled test, publish a draft, apply, share and withdraw a score, update the stage and close the job. Test a different employer, revoked consent and mixed-source scores through the API and UI. Verify retained applications and correct [status notifications](../app/api/company/applicants/route.js).

**Monitoring.** Track failed applications, delayed stage notifications and authorization failures. Investigate any score visible outside the approved consent and eligibility rules.

#### Phase 9 — Complete administration, community and account tools

**Goal.** Make operational tasks consistent and high-impact actions deliberate.

**Key changes**

| Surface | Proposed changes |
| --- | --- |
| `/admin` and `?tab=analytics` | Show activity, engagement and approval workload with accessible chart summaries. |
| `?tab=users` and `?tab=approvals` | Keep role filters, administrator filtering, profile review and explicit access confirmations. Preserve restrictions on self-management. |
| `?tab=questions` and `?tab=jobs` | Provide structured editing, searchable collections and deliberate removal or closure. |
| `?tab=activity` and `?tab=settings` | Preserve the audit history and label provider configuration separately from verified service uptime. |
| Proposed `/admin?tab=resources` | If approved, expose the existing moderation endpoint. Explain that rejecting a pending item deletes it. |
| `/dashboard/resources` and `/dashboard/community` | Distinguish pending submissions from published resources. Prioritize real discussions and remove sample rankings from the production experience. |
| `/dashboard/notifications` and shared bell | Provide explicit read actions and avoid routing non-student roles to the student-only center. Use a shared panel for other roles if approved. |
| `/dashboard/profile` | Group personal, professional, education and link fields. Keep photo upload, read-only email and clear save feedback. |
| `/dashboard/billing` | Share pricing presentation with the public page. Show usage, expiry, payment history, renewal and cancellation consequences. |

**Dependencies.** Phases 0A–0C, 1 and 3, commercial decisions, [admin views](../components/admin/), [resource moderation](../app/api/admin/resources/route.js), [notification bell](../components/ui/notification-bell.jsx) and existing subscription APIs.

**Risk and mitigation.** Preserve server-side permissions, payment verification and audit events. Use the existing plan source for prices. Confirm high-impact actions and show errors before changing visible state.

**Test gate.** All eight existing admin views work on desktop and mobile. Each role can access relevant notifications. Test Free limits of five interviews and three resume analyses per month and ten coach messages per day. Repeat 0A for 30- and 365-day purchases, tier changes, renewals, interrupted activation and refunds. Check expiry, cancellation through the paid term and audit records for sensitive actions.

**Monitoring.** Reconcile subscription and access states. Track quota discrepancies, missed audit entries, moderation age and role-routing errors.

#### Phase 2A — Optional interactive character hero

**Goal.** Test whether a small character response helps visitors notice feedback and try a revision.

**Key changes.** Keep the approved poster visible while a lightweight character model loads. On sample selection, the candidate turns toward the answer. On retry, a short gesture directs attention to the highlighted improvement. Keep controls in HTML. No camera or microphone permissions, looping idle animation or 3D runtime in authenticated pages.

**Dependencies and risk.** Require separate approval after phases 2 and 4 and before the final phase 10 checks. Review the cost of rigging and mobile optimization. Compare existing Framer Motion transitions with a small Three.js / React Three Fiber prototype only if depth adds value. Try an 80–180 KB poster, 0.5–1.2 MB GLB, 20–40k triangles and 512–1024px textures. Keep the poster if those budgets compromise anatomy or readability.

**Test gate.** Verify reduced motion, load failure, low-power devices, keyboard access and disabled WebGL. Render on demand and stop offscreen. Compare sample completion against the static hero with a pre-agreed sample size and minimum useful lift. Retain the static version if evidence is inconclusive or phase 10 performance targets are missed.

**Monitoring.** Compare demo completion, render failures, fallback frequency, transferred bytes and mobile Web Vitals by variant.

#### Phase 10 — Validate the complete product

**Goal.** Produce a release recommendation with evidence for every major journey.

**Key changes.** Extend [existing tests](../__tests__/), run visual and functional checks, capture final portfolio screenshots with synthetic data, and prepare a release and rollback plan. Keep release authorization separate.

**Dependencies.** All approved phases, controlled test accounts, test-mode provider access and approved browser testing tools.

**Risk and mitigation.** Prior checks cannot establish current production readiness. Record browser, device, test data, result and unresolved limitations. Keep real charges, live messages and production data out of routine regression tests.

**Test gate.** Rerun all earlier gates, including optional features selected for release. Require evidence for each item below.

- **Coverage** — Review all 36 pages, eight existing admin views, approved additions, loading states, empty states, errors, 404s, social previews and email templates.
- **Responsive behavior** — Check 320–430px phones, 768–900px tablets, 1024–1280px laptops and 1366–1920px desktops. Test landscape, zoom, long text and mobile keyboards in Chromium, Firefox and Safari where available.
- **Accessibility** — Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Check normal text at 4.5:1, large text and essential control boundaries at 3:1, keyboard access, focus restoration, screen readers, reduced motion and chart alternatives.
- **Performance** — Target [Core Web Vitals](https://web.dev/articles/vitals) at the 75th percentile on mobile and desktop separately. Aim for LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1. Record lab results separately until field data is available.
- **Regression** — Verify authentication, role boundaries, API compatibility, session recovery, media cleanup, AI failures, quota limits, booking conflicts, payments and hiring privacy. Rehearse backup restoration and rollback with synthetic data. Any unresolved critical integrity, access or recovery case blocks release.

**Monitoring.** Run a simulated failure through alerting, triage, recovery and reconciliation. Record release and rollback owners. After separate release approval, review errors, payment and credit integrity, score eligibility and the practice funnel against baseline at rollout, after 24 hours and after seven days. Pause rollout on critical failures.

### Technology decisions

Retain Next.js, React, MongoDB, existing AI services and provider integrations. Keep saving answers and verifying payments in the application. Use the existing analytics, health checks and structured logs first. Revisit a dedicated error tracker if the team cannot trace a critical test failure within 30 minutes after adding correlation IDs.

**Reliable delivery.** If phase 0A or 3 reproduces lost work, record pending tasks with the business change in MongoDB, using one document or a transaction where supported. Give each task a unique key, bounded retries, a claim expiry and a manual replay path. Verify that a scheduler can run often enough. Test interruption after sending and before marking success. Use provider deduplication where available. Keep the primary interview response interactive.

| Technology | Recommendation and simpler option | Evidence needed to reconsider |
| --- | --- | --- |
| Managed job queue | Defer. Start with persistent tasks and a scheduled processor. A queue adds vendor cost and still requires repeat-safe handlers. | Fewer than 99% of important jobs finish within five minutes over seven days despite tuning, with evidence that scheduling or throughput is the bottleneck. |
| Kafka | Defer. Use stored events and application jobs for reconciliation. A streaming platform adds brokers, schema management and consumer operations. | At least three independent consumers need ordering or replay and the simpler solution misses agreed targets in a load test at twice measured peak. |
| n8n | Defer. Use existing handlers, email and scheduled summaries. Workflow hosting adds credential management, execution data and support costs. Keep payment, credit, scoring and authorization decisions in application code. | At least three frequently changing internal workflows cost over four hours of manual work per month for two consecutive months. Review data handling and total cost first. |

These are proposed review triggers. Crossing one calls for comparison and approval before adoption.

### Budget and scope boundaries

**Engineering.** The previous 56–85 developer-day estimate assumed a primarily visual redesign and available artwork. The revised **80–123 developer-days** include verification, an allowance for targeted repairs, per-phase integration tests and monitoring, the same-question retry and final validation. At five dedicated days a week, that is roughly **16–25 working weeks** for one experienced full-stack developer. The optional interactive hero adds 6–10 developer-days, bringing the total to **86–133**.

Assume timely reviews, a usable isolated environment, existing provider access in test mode, no major migrations and finished art supplied separately. The 20–33 days in phases 0–0C include investigation and limited repairs to the current flows. Reduce that allowance for risks ruled out. Re-estimate if verification reveals historical payment reconciliation, substantial data repair, new entitlement rules or provider replacement. Exclude approval waits, independent art production and ongoing support from engineering time.

**Retired art allowances.** The following earlier assumptions are preserved for context only. These figures were illustrative, never verified quotes. Commissioning, paid licenses and new hardware are excluded from the portfolio.

| Path | Assumed work | Indicative cost |
| --- | --- | ---: |
| In-house static renders | Existing artist, editable rights-cleared model, workstation and free tools. Allow 6–10 artist-days for correction, three poses, lighting and crops. | ₹0–₹5,000 incremental expenses, excluding labor |
| Commissioned static character and studio | Rebuild from the reference if needed, three poses, simple desk set, desktop and mobile compositions, social and email crops, two review rounds. Assume 10–16 artist-days at ₹4,000–₹6,000/day. | ₹40,000–₹96,000 |
| Optional interactive asset for 2A | Add rigging, short gestures, optimized mesh and export. Assume 4–8 artist-days at ₹4,000–₹6,000/day. | Additional ₹16,000–₹48,000 |

The earlier commissioned scenario totaled **₹56,000–₹1,44,000** before taxes or separate licenses. An editable model and rights were never established by that estimate. A reference image alone may require a full rebuild. Use the [zero-spend art direction](#design-without-art-spend) for the portfolio.

**Operating costs.** The earlier assumption of ₹0 in new software subscriptions did not account for usage. Hosting, database, AI evaluations, transcription, email, image delivery and payment processing remain usage-dependent. Actual usage, service plans and prices remain unverified.

**Outside this estimate.** Live speech-to-speech interviews, a continuously animated interviewer, webcam assessment, native video rooms, persistent study tasks, payouts, major infrastructure changes and separately scoped optional features require estimates of their own.

### Review checklist

- [ ] Confirm who may run phase 0, which test environment to use and who owns each exception.
- [ ] Set slot holds, late-payment recovery, subscription carryover and Elite benefit rules.
- [ ] Agree on credit use, draft retention, included rewrites and the cost of new rounds.
- [ ] Approve the rubric, score eligibility, legacy treatment, consent and data retention rules.
- [ ] Review the candidate study, model rights, poses, mobile crop and art budget. Decide on live 3D separately.
- [ ] Confirm phase order, test gates, monitoring targets and revised estimates after verification.
- [ ] Authorize implementation phases and any eventual release separately.

</details>
