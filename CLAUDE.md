# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Development guidelines

### Development

- Understand existing code before modifying it.
- Follow existing architecture and conventions.
- Prefer simple, maintainable solutions.
- Avoid unnecessary abstractions and dependencies.
- Avoid unrelated modifications.

### Security

- Never expose credentials or environment variable values.
- Never commit .env files. The `.env.example` template is the one tracked exception and must hold placeholders only.
- Never hardcode secrets.
- Ask before destructive database operations.
- Never deploy or push code without explicit permission. Pushing to `main` deploys to production.

### Testing

- Run relevant tests after implementation.
- Run the full test suite once at completion when appropriate.
- Avoid repeatedly running passing tests.
- Perform additional verification for risky changes.

### Workflow

- Explain the implementation plan before major changes.
- Provide short progress updates.
- Work independently on routine decisions.
- Identify unrelated improvements separately.
- Report anything unfinished or unverified.

### Code review

- Check correctness, maintainability and performance.
- Check edge cases and error handling.
- Review changes before declaring completion.

### Learning

- Explain important engineering decisions.
- Explain unfamiliar concepts with examples.
- Help the user understand the code so they can maintain it themselves.

## Commands

Node 22 is recommended. CI runs 20.x and 22.x, and Mongoose needs at least 20.19.

```sh
npm ci                 # install
npm run dev:local      # http://localhost:3000 with a temporary database and made-up people
npm run dev            # the same address with the database in .env, which can be the live one
npm run lint           # eslint; ignores scratch/ and tools/interview-room/
npm test               # all Jest suites
npm run build
npm run check          # lint, build, then test
npm run test:browser   # builds the demo and visits it in Chrome (e2e/)

npm test -- __tests__/payments/plans.test.js                     # one file; a folder such as __tests__/payments works too
npm test -- __tests__/payments/plans.test.js -t "part of name"   # one test
```

- Try changes with `npm run dev:local` (`scripts/dev-local.mjs`, `lib/demo/local.js`). It never uses the database in `.env`, and switches off every setting in `.env.example` except the AI keys. A new setting that can reach the outside world therefore needs a line in `.env.example`. `lib/demo` files it loads run in plain Node, so their imports need the `.js` ending.
- `tools/interview-room/` renders the room pictures in `public/landing/room/`. The app does not import it.
- Copy `.env.example` to `.env.local` for setup. `GET /api/health` answers 503 only without the database; other problems are in `problems`.
- CI also runs `npm audit`, and any finding of any severity fails that job. Vercel deploys every push to `main` without waiting for CI.

## Architecture

One Next.js 16 App Router app holds both the React 19 UI and the API (`app/api/**/route.js`), backed by MongoDB through Mongoose. The code is plain JavaScript. `@/` maps to the repo root.

`lib/` has a folder per subject: `accounts`, `admin`, `ai`, `bookings`, `demo`, `email`, `hiring`, `learning`, `payments`, `practice` and `site` (health, live check, security policy). Only what every subject uses stays directly in `lib/`, such as `db.js`, `models.js`, `api.js` and `middleware.js`. `__tests__/` uses the same names, plus `core` for those shared files and `ui` for shared components.

There are four workspaces: `/dashboard` (student), `/interviewer`, `/company` and `/admin`. `isAdmin` is a flag on the user, separate from `accountType`, and takes precedence in `lib/accounts/dashboard-path.js`.

### Authentication

The API trusts only the app's own JWT in the httpOnly `accessToken` cookie (or a bearer token), issued by `setAuthCookies` in `lib/accounts/auth.js`. NextAuth (`lib/accounts/auth-options.js`) only handles the Google/GitHub handshake: `/auth/callback` then calls `POST /api/auth/oauth-session`, which swaps the NextAuth session for that cookie. The access token lasts 12 hours. Signed-in pages use `fetchWithSession` (or `sendJson`, which calls it): on a 401 it renews the login through `POST /api/auth/refresh` and repeats the request once. If the server can't say whether the login still works, it throws like a lost connection, and `DashboardShell` leads to the login page only for a real refusal. The refresh cookie lasts 14 days. A password reset moves `loginsValidFrom`, and `loginStillValid` in `lib/accounts/auth.js` then refuses every older access, refresh and Google/GitHub login. The cookies carry the `loginsValidFrom` that was read when the login was checked, so pass `setAuthCookies` that same user record. Changing the password while logged in (`/api/users/account`) does the same, and gives this device new cookies. A suspension blocks them too, and it closes a company's open jobs in the same transaction.

There is no Next.js middleware or proxy file. `lib/middleware.js` is a helper, and page protection in `DashboardShell` is client-side only, so every route handler must enforce access itself.

### Demo site

The one-click demo is a second deployment of this repo with `NEXT_PUBLIC_DEMO_MODE=1` and its own database, whose name must end in `_demo`. `requireAuth` refuses every change there except the ones listed in `lib/demo/rules.js`; a route that accepts changes without `requireAuth` must call `refuseInDemo` itself, and `__tests__/demo/demo-database.test.js` checks every route. `lib/demo/world.js` holds the shared made-up people, and `lib/demo/student.js` each visitor's own student. Its latest round must keep a question with two tries (`SAMPLE_SCORES`), because “View a sample comparison” on the entrance opens it through `/dashboard/interview?show=comparison`. The homepage shows that same comparison (`components/landing/Features.jsx`), so its sentence must still fit when the `slowPage` answers change. Every row a visitor owns has `demoExpiresAt`, one day after they arrived, and MongoDB removes it then (`lib/demo/visits.js`). A new model that visitors can fill needs that plugin and a line in `OWNER`; create such rows with `save()` or `create()`, because an upsert skips the plugin. `maintainDemo` renews the made-up data, one run at a time (`DemoState`), started by a visitor or by Vercel's daily job with `CRON_SECRET`. Anyone can be admin in the demo, so admin lists of accounts must use `shownUsers`, and totals about their rows `shownRows`. A refused change isn't an error: give an error box `problemClass` (`lib/demo/mode.js`), so that `DEMO_REFUSAL` isn't red.

### Route handler pattern

```js
const limited = await applyRouteRateLimit(request, 'area:action', { limit, windowMs, message });
if (limited) return limited;
const auth = await requireAuth(request, { accountType: 'student', requireVerified: true });
if (auth.error) return auth.error;
await connectDB();
const body = await safeJson(request); // null on invalid JSON; strips $-prefixed keys
```

- Responses are `{ success, message?, ...data }`. Use `jsonError` from `lib/api.js` for failures.
- `requireAuth` returns `user` only when a role, admin, verified or `includeUser` option is passed. That user is a limited projection without plan or usage fields.
- Practice, AI tools, analytics and job applications belong to students, so their routes ask for `accountType: 'student'`. Notifications, community, resources and profiles are shared.
- Password rules live only in `lib/accounts/password.js`; the forms and `lib/validation.js` both use them. New passwords hold at most 72 bytes, the limit of bcrypt; login accepts older, longer ones.
- `applyRouteRateLimit` counts per network, and also per person when it gets a `subject`. Routes that create something others can see need one. Limits are skipped in development.
- Text that people send has a schema with a length limit in `lib/validation.js`, and the form uses the same limit. Its messages are shown to people, so write them out.
- Codes in email links are saved only as a hash (`lib/accounts/email-codes.js`), and looked up by it.
- Lists that can grow come in pages: `pageFrom` (`lib/paging.js`) on the server and `usePagedList` in the browser. Rows that the reader adds or takes out are sent along as `shift`, or the next page would repeat or skip as many. Numbers about the whole list come from MongoDB with the first page (`applicantSummary`, the expert's `totals`), and the browser only counts its own changes along (`afterMove`). A new list needs an index that also covers its order; `__tests__/core/long-lists-database.test.js` checks that with many rows.
- Admin routes use `adminRoute`, `pageOf`, `searchFilter` and `recordChange` from `lib/admin/server.js`. Call `recordChange` only after the change has succeeded.
- Status changes (bookings, applications, listings) put the expected current state in the `findOneAndUpdate` filter and return 409 when nothing matches. Keep that pattern so stale tabs and double clicks cannot apply a change twice.
- Changes that must happen together use `transaction` from `lib/transaction.js`. MongoDB may run the callback more than once, so nothing in it may send a message or call another service, and every query needs the `session`. Work that goes on after the answer, such as an email nobody waits for, belongs in `after()`, because Vercel may stop anything else. Two requests exclude each other only if both write to the same document. Transactions need a replica set, also locally (`docs/setup.md`).

### Data model

All Mongoose models are in `lib/models.js`. Interview answers and community replies are embedded documents. `User` holds the current plan, usage counters and cached study plan (ticked tasks are in its `done`, by their places in the plan, and a tick is saved only while the task's words are still the same), while `Subscription` holds payment history. A student's averages and totals are never stored. Each finished round keeps a few numbers about itself (`roundNumbers` in `lib/practice/student-progress.js`), and `lib/practice/student-rounds.js` lets MongoDB add them up, so no answer is ever loaded. Only unfinished rounds can be deleted, because deleting weak ones would raise the average that companies see. Raise `NUMBERS_VERSION` when those numbers change: older rounds then get theirs again the next time they are read. `test-utils/numbers-by-hand.js` works everything out the slow way, and the tests check that both agree.

### Plans and quotas

`lib/payments/plans.js` is the only source for prices, limits and feature flags. Plan expiry is evaluated on read by `getEffectivePlan`, with no cron job, so never check `user.plan` directly. `lib/payments/usage.js` tracks monthly and daily counters in UTC. Gated routes return `upgradeRequired()` (HTTP 402, code `UPGRADE_REQUIRED`). The page turns it into a sentence with `limitReached` (`lib/payments/plan-limit.js`) and shows it where its other errors appear, with `PlansLink`. `planSummary.left` says how much of the month is left. A flag in `PLAN_LIMITS` does nothing until a route checks it, so add both together. Analytics are free for everyone. `sessionPrice` applies the Elite discount: the order route decides the charge, and the booking page only shows it.

### Payments

Amounts are always derived on the server. A plan is paid for only on the Billing page; the pricing page leads there. Subscriptions create a `pending` row with the order, then `/api/subscriptions/verify` and the Razorpay webhook both activate it through `lib/payments/subscriptions.js`. Paying again for the same plan adds time; a different plan starts at once and replaces the time left. Refunds go through `lib/payments/refunds.js`: each one is saved on its payment, a part refund changes nothing else, and a full one makes `recalculatePlan` rebuild the plan from the orders that still count, or opens the booked slot again. Every change to an expert's times (saving, removing, holding, paying, declining, refunding) goes through `withCalendar` in `lib/bookings/booking-payments.js`, which also checks the expert's other times that overlap. Bookings hold the slot and create a `pending_payment` row together, before Razorpay is asked for an order; then the browser and the webhook both settle it, and the interviewer confirms or declines it. A payment that finds its time taken becomes `refund_due`. Nobody refunds automatically: `refundsDue` in `lib/payments/refunds.js` finds the bookings whose money still has to go back, admins see them under Refunds, and `notifyAdmins` tells them about new ones. Simulated booking checkout works only in development with both Razorpay keys unset. Subscriptions have no simulated mode.

### AI

All chat-model calls live in `services/langchain.js` (Groq through LangChain, model set by `GROQ_MODEL`). Transcription calls Groq Whisper directly in `app/api/interviews/transcribe/route.js`. Live words (`components/practice/live-words.js`) are only a preview: the browser streams the recorder's pieces to Deepgram with a 30-second pass from `/api/interviews/live-token` (connected while the student still reads the question, because connecting takes over a second; no sound is sent before the recording), then falls back to the browser's own speech service, then says that there are none. Question writing and the resume check catch errors and return rule-based content, so a successful response does not prove the model ran; look for `langchain.*_failed` logs, `_fallback`, or `modelUsed`. Nothing makes up a score: `evaluateAnswer` throws, the first answer is saved with `modelUsed: 'unscored'` and no marks, and `scoreSaved` on the answer route has the same words scored later, also from History. Until then `summary.avgScore` ignores that answer, and is null when no answer has a score. A second try that can't be scored is not saved. When Groq refuses a reply only for its format, `repairMarks` (`lib/ai/ai-reply.js`) uses it anyway, but never fills in a mark, feedback or a check for cheating. Log errors of the AI through `aiProblem`, because their message can hold a student's words. Older rounds can still hold labelled estimates (`isEstimate`). An answer that tells the examiner how to mark it gets zero (`steersExaminer`), and it stays in the average, because leaving it out would let a student hide a weak round. Before any marks, the AI copies the answer's best sentence and says what it does (`lib/ai/answer-proof.js`): if it explains nothing and tells of no event, the code allows at most 39. Failed help must not cost a free turn: the coach and the study plan throw instead of falling back, so their routes return 503 with nothing counted or saved, and a resume result with `_fallback` is neither counted nor saved. The coach's reply is sent as lines of JSON while it is written (`coachReply`, `lib/ai/read-lines.js`): `{ text }` pieces, then `{ done }` or `{ error }`. Only a reply that the AI itself ended with `stop` is whole. Any other one, also one cut off at the length limit, is neither counted nor remembered. A reply is added only to the row and `generation` it began in. Clearing moves the generation, so a reply to an earlier question can't bring the conversation back. Older coach messages are summarised after the reply, in `after()`. The work a student waits for shares one time limit per request (`timeLimit`), which must stay below the 30 seconds in `vercel.json`. Groq's free plan allows about 100 requests a day and 8,000 tokens a minute for the live site and the demo together, so avoid extra AI calls. `watchedFetch` in `lib/site/service-health.js` saves how each request to Groq went, so every new one must go through it. `/api/health` and Admin, Settings show it, with the state of the key and models, and `.github/workflows/live-check.yml` makes GitHub send an email when a site has problems (`lib/site/live-check.js`). `app/error.js` reports crashed pages to `/api/errors`. Every route asks `takeAIRequest` (`lib/ai/ai-allowance.js`) before it uses the language model: it gives each person a part of the day (in the demo, each network) and keeps some for new people. Like the rate limits, it is off in development. Text interpolated into a `ChatPromptTemplate` string is parsed for `{}` placeholders, so pass user or model text as input variables.

`questionsForRound` in `lib/practice/practice-questions.js` fills a round. Technical questions come from the admin's question bank first, then the AI, then `lib/practice/built-in-questions.js`. Behavioural ones come only from the bank and the built-in list, because the AI sometimes labels "Can you define TCP?" as one; its built-in list must stay longer than the longest round (10) at every level. A mixed round has separate places for both kinds. Questions the student had lately are used only when nothing new is left. All must fit the chosen role, level and type. If there are too few, `POST /api/interviews/start` gives the interview back and says what is ready, instead of using another role. `lib/practice/practice-roles.js` holds the only list of job roles, and `practiceRole` turns the older names in saved rows into today's.

### Dates and shared rules

Booking dates and times are stored as IST strings (`YYYY-MM-DD`, `HH:MM`). Use `lib/bookings/booking-time.js` rather than parsing them with `new Date()`. Open times of one expert cannot overlap; `scripts/check-data.mjs` finds older ones that do. Student progress and admin charts also use IST. Job stages, job types and the 15-day listing window are in `lib/hiring/hiring.js`. Interviewers are public only when they match `publicInterviewer` in `lib/bookings/interviewer-visibility.js`. A company can always write drafts, but publishes only when `companyApproved` (`lib/hiring/company-approval.js`) says so. Losing the approval closes its jobs, like a suspension.

### Frontend

Nearly every page is a client component that fetches its own data. All workspace layouts wrap `components/layout/DashboardShell.js`, which loads `/api/users/me` and provides `useWorkspaceUser()`. Public pages ask `/api/users/me?visitor=1`, which answers a logged-out visitor without an error. There is no NextAuth `SessionProvider`: it asked for a session that nothing used, twice on every page. After changing the profile or plan, dispatch a `prepedge:user-updated` window event with the new user in `detail`. `useWorkspaceList` in `components/ui/use-workspace-list.js` handles list loading, failure and retry.

"Practice again" links use `usePracticeRound` (`components/student/interview-request.js`), which passes settings in memory instead of the URL so that a refresh or shared link cannot spend an interview credit.

The practice round (`app/dashboard/interview`) fills the screen without the sidebar, through `fullScreenPaths` on `DashboardShell`. The blue `SignalOrb` on the chair stands for the interviewer, and only shows what the words on the page already say. The steps of the round all go through `roundReducer` in `components/practice/round.js`, and the unfinished answer is kept in `localStorage` until it is submitted. Recordings (`spoken`, then `recordings` in `round.js`) stay in the page's memory so that the student can hear them with `VoiceNote`; they are never saved, as the privacy page says. A second try at a question is stored in `answers[].retry`; the first answer never changes, and every score and average uses only the first. `lib/practice/practice-answers.js` decides what counts as an answer (at least 10 characters, not a skip), which have no score yet and which old ones hold a basic estimate. Such rounds are labelled for the student. The average a company sees (`lib/hiring/application-score.js`) covers only rounds the AI scored completely, and a student shares exactly the number on their screen: if it changed, the server answers `SCORE_CHANGED` and nothing is sent.

Everything people read uses American spelling. A few saved values are British, such as the category `Behavioural`: never change those, and show them through `topicName` (`lib/wording.js`), which also gives the skills in a study plan the dashboard's names. A page that runs in the browser can't export its title, so `DashboardShell` sets it from the menu (`usePageTitle`), and public pages have a small `layout.js`. In the demo, a form that will be refused says so at its top with `DemoNote`.

`components/ui/react-bits/` holds components from React Bits, shortened to what the app uses and drawn with its own colors. Only `Counter` is the unchanged original. Keep their `LICENSE.md`. Waits for the AI show `LatticeLoader`.

The look is a blue room: blue is the room, and yellow is only for the candidate's voice and scores. Its colours, type and buttons are CSS variables in `app/design.css`, and every page uses them. The logo is `app/icon.svg`, which is also the browser tab's icon; `app/favicon.ico` (16, 32 and 48 pixels) and `app/apple-icon.png` (180 pixels, without round corners) are drawn from it, so draw them again when it changes. Public pages and the practice round also wrap themselves in `room-theme` (`app/room.css`) for larger type and full-width sections. Tailwind's `violet`, `indigo`, `purple` and `blue` classes all map to the room's blue in `tailwind.config.js`.

Every page is built once for everybody, and Vercel serves it from near the visitor; only `app/api` runs for each request. So a page can't use `cookies()`, `headers()` or `searchParams`, and `useSearchParams` in a public page would leave it empty until the JavaScript has loaded. Read the address with `AddressParams` (`components/ui/address-params.jsx`) instead. A new public page needs a line in `app/sitemap.js`. `scripts/check-static.mjs` checks this after the build in CI. What depends on today, such as the year in the footer, has to be corrected in the browser.

The browser may only use the addresses in `lib/site/content-security-policy.js`, so a new outside service needs a line there; the console says what was blocked. `lockPages` writes the fingerprints of each page's inline scripts into the page, and no other inline script runs. `scripts/lock-scripts.mjs` (`postbuild`) does that after a build. Vercel copies the pages earlier, at the end of `next build`, so there `lib/site/build-adapter.mjs` does it just before; the live check notices if it's missing. In development only the header applies. Links to a page that the demo doesn't have, such as Contact, use `MainSiteLink`.

Styling combines Tailwind with CSS variables from `app/globals.css` and `app/design.css`. `app/workspace.css` and `app/public.css` cover the dashboard and public pages, and some routes add their own CSS file.

### Personal details

`lib/bookings/booking-fields.js` lists what each side of a booking may see; every booking response uses it. Student notes never go into a calendar event. Deleting a job erases what its applicants sent and leaves each student a line in `removedJob`. Withdrawing an application erases the same and sets `withdrawnAt`; the row stays, so nobody can apply twice, and every query for a company leaves it out.

`deleteAccount` in `lib/accounts/delete-account.js` removes an account in one transaction. Models in `OWNER` go by themselves (`GOES_WITH_ACCOUNT`), so any other new model that names a person needs a line there. Payments and paid sessions stay without a name, so code that reads them must expect that the student, expert or service is gone. `deletionBlocked` refuses while a paid session is ahead, a refund is due or a payment may still arrive; a payment that arrives even later goes to the admins as a refund. Admins can't delete themselves.
A resume's text and contact details are never saved, only the result. `lib/accounts/cloud-photos.js` deletes a profile photo from Cloudinary when it is replaced or removed. `scripts/check-data.mjs` finds older rows that still hold such details, and erases them with `--fix`.

`lib/ai/read-pdf.js` reads uploaded PDFs with `unpdf`, with limits on pages, letters and time. Version 1.9 and later need Node 22, so it stays on 1.8 while CI also runs Node 20. `@googleapis/calendar` stays on 16 for the same reason.

## Tests

Jest runs in jsdom by default. Route tests need `/** @jest-environment node */` on the first line, import the handlers directly, and mock `@/lib/db` and `@/lib/middleware`. Files named `*-database.test.js` call `withTemporaryDatabase` (`test-utils/database.js`), which starts a temporary MongoDB replica set; the others mock `@/lib/models` too. No test uses the database in `.env`.

`e2e/` holds the browser test (Playwright). `e2e/server.mjs` builds the demo site with a temporary database, and `GROQ_BASE_URL` points it at `e2e/fake-ai.mjs`, so it never uses real AI requests. It opens every page in the menu of all four roles and fails on a crash, a console error or a failing request, so a new menu page is covered by itself. `E2E_BUILT=1` skips the build. It replaces `.next` with a demo build: build again before `npm start`.

`npm run bench:judge` (`bench/judge/`) measures the AI examiner: it sends example answers through the real `evaluateAnswer` and checks the order of the scores, special cases and, with `twice`, steadiness. It uses 25 real AI requests, so never run it in CI or without asking; `list` shows the examples for free. Run it after changing the scoring prompt or model, and compare with the saved run before it. A failed check is a finding about the examiner, so don't change an example or a range to make it pass. `bench/judge/app-imports.mjs` lets plain Node load files that use `@/`.

`jest.setup.js` mocks `next/navigation` and `fetch` globally.

## Documentation accuracy

`README.md` and `docs/setup.md` are current; the README is the overview, and setup, configuration, the API and deployment are in `docs/setup.md`.
