# Setup and reference

Everything needed to run, configure and deploy PrepEdge. For an overview of the project, start with the [README](../README.md).

[Install](#install) · [Configuration](#configuration) · [API reference](#api-reference) · [Testing](#testing) · [Deployment](#deployment)

## Install

Use **Node.js 22** with npm, Git, and either a free Atlas cluster or a local MongoDB server. CI also tests Node.js 20. The locked Mongoose version requires at least Node.js 20.19.0.

Bookings, job applications and the first admin are saved with transactions, which MongoDB allows only on a replica set. Atlas always is one. A local server becomes one when you start it with a name and set it up once:

```sh
mongod --dbpath <an empty folder> --replSet rs0   # keep this running
mongosh --eval "rs.initiate()"                    # only the first time
```

Without this, those actions fail with `Transaction numbers are only allowed on a replica set member or mongos`.

### The quick way: a temporary database

```sh
npm ci
npm run dev:local
```

This starts the app with its own database on this computer, filled with the demo's made-up people, and prints a login for a student, an expert, a company and an admin. It is a normal site and not the demo, so everything can be changed. Ctrl+C stops it and deletes the database. The first start downloads MongoDB, the same one the tests use.

It never uses the database in `.env` or `.env.local`. Email, payments, photo storage, Google and GitHub are switched off, so nothing real can be sent or charged: booking a session uses the simulated checkout, and new accounts can't be verified by email. Only the Groq and Deepgram keys are taken from your files, so AI scores still count toward your daily limit. To use another port, set `PORT`.

**Use this for trying out changes.** `npm run dev` uses whatever database your `.env` names. If that is the live one, every test changes real data.

The steps below are for running the app with your own database and services.

### 1. Clone and install

```sh
git clone https://github.com/GitRohanM/PrepEdge-v2.git
cd PrepEdge-v2
npm ci
```

### 2. Configure the app

Copy [`.env.example`](../.env.example) to `.env.local` in the repository root. If you already have a configured `.env` or `.env.local`, update it in place. Values in `.env.local` override matching entries in `.env` during development.

```powershell
# PowerShell
Copy-Item .env.example .env.local
```

```sh
# macOS or Linux
cp .env.example .env.local
```

Replace sample values and clear unused provider keys. Keep real credentials out of version control.

| Variable | Local value |
| --- | --- |
| `MONGODB_URI` | Your connection string, for example `mongodb://127.0.0.1:27017/prepedge?replicaSet=rs0` for a local database |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `NEXTAUTH_SECRET`, `ADMIN_SECRET` | A separate random value for each secret |
| `NEXTAUTH_URL`, `NEXT_PUBLIC_BASE_URL` | `http://localhost:3000` for both |
| `GROQ_API_KEY` | Your Groq key for AI features and audio transcription |
| `GROQ_MODEL` | Optional chat model ID, defaulting to `openai/gpt-oss-120b`. Transcription uses Whisper independently. |
| `DEEPGRAM_API_KEY` | Optional. A Deepgram key with Member permission, which shows words live while a student speaks |

Run this command once per secret and copy each result into its own variable.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

**Before registering with email and password**, [configure a sender](#email-delivery). You need the verification link to sign in.

### 3. Start and verify

```sh
npm run dev
```

Open [PrepEdge](http://localhost:3000) and check [the health endpoint](http://localhost:3000/api/health). A healthy database returns HTTP 200 with `status` set to `ok`. If you get HTTP 503, check the database connection string and network access, then restart the dev server.

[Create a student account](http://localhost:3000/signup), follow the verification link, and [sign in](http://localhost:3000/login). Start a [mock interview](http://localhost:3000/dashboard/interview), submit an answer, and check that feedback appears. With Groq configured, PrepEdge can generate questions from an empty question bank. No seed step is required.

The health endpoint also says whether the AI, voice recognition and the pages work (`problems`). It asks Groq for its list of models at most once an hour, which uses none of your AI requests. It doesn't verify email, OAuth, or payments.

## Configuration

Restart the development server after editing environment variables.

### Email delivery

Choose one sender for verification, password resets, booking messages, and application updates.

| Provider | Configuration |
| --- | --- |
| Gmail | Leave `RESEND_API_KEY` empty. Set `EMAIL_USER` to a dedicated mailbox and `EMAIL_PASS` to its Google app password. Recipients see the mailbox address alongside the PrepEdge name. |
| Resend | Set `RESEND_API_KEY` and `EMAIL_FROM` using a sender on a verified domain. A nonempty key selects Resend even when Gmail credentials are present. Delivery errors never switch providers. |

Set `CONTACT_EMAIL` to the inbox that receives contact form submissions. It defaults to `EMAIL_USER` and does not enable outbound mail on its own.

If the selected sender is missing required settings, registration, verification resends, and password reset requests return HTTP 503. Once configured, test with an inbox you control. Verification links expire after 24 hours and password reset links after one hour. Local links open on the machine running PrepEdge.

The [shared template](../lib/email/email-template.js) includes HTML and plain text. It uses no images, so it reads the same when a mail app blocks them.

### OAuth sign-in

Match the provider credentials and callback URL to the same OAuth application. Use a separate development app if the production app only accepts its deployed callback.

| Provider | Credentials | Local callback URL |
| --- | --- | --- |
| Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `http://localhost:3000/api/auth/callback/google` |
| GitHub | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | `http://localhost:3000/api/auth/callback/github` |

If GitHub rejects `redirect_uri`, compare the registered callback with the URL above and check that `NEXTAUTH_URL` matches the local origin.

### Other integrations

| Feature | Environment variables |
| --- | --- |
| Razorpay payments | Use test keys for `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` locally. Set a separate `RAZORPAY_WEBHOOK_SECRET` that matches the webhook configured at the public HTTPS URL ending in `/api/razorpay/webhook`. |
| Booking calendar events and Meet links | Google client credentials plus `GOOGLE_CALENDAR_REFRESH_TOKEN`. Optional `GOOGLE_CALENDAR_ID` defaults to `primary`. |
| Cloudinary profile photos | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and optional `CLOUDINARY_FOLDER` |
| Hourly rate limits | `CONTACT_RATE_LIMIT_PER_HOUR` applies per network. `AI_RATE_LIMIT_PER_HOUR` and `WHISPER_RATE_LIMIT_PER_HOUR` apply per account, with a limit 20 times higher per network. |

Add `WHISPER_RATE_LIMIT_PER_HOUR` manually to override the default of 20 transcription requests per hour.

### Admin dashboard

The [admin dashboard](http://localhost:3000/admin) uses the same sign-in as other roles. Admins can review interviewer profiles under Approvals and manage access under Users. The server checks account status on authenticated requests, including those with previously issued tokens. Another admin must make changes to your own access.

The overview and analytics charts use Indian Standard Time. Completed interviews appear on the day they finish. The completion rate measures the share of sessions started in the selected period that have finished. Closing a published listing preserves its applications. Private drafts stay with the company.

Activity history starts when the new admin handlers are deployed. It records the actor, action, target and time of successful changes. The dashboard warns if a change succeeds but its history entry cannot be saved. Settings reports whether provider configuration is present without showing credentials or making test calls.

### First administrator

Register and verify the account first. From a local API client, send a JSON body with the registered `email` and a `secret` matching your server's `ADMIN_SECRET` to [`POST /api/admin/make-admin`](../app/api/admin/make-admin/route.js). Sign in again and open [the admin panel](http://localhost:3000/admin). This works only while the site has no active admin; after that, an admin gives access under Users. Remove `ADMIN_SECRET` once you have an admin.

**If every admin is suspended,** nobody can use the admin panel. To recover, set `ADMIN_SECRET` again and send the same request with `"recover": true` for a verified, active account. The activity log shows it as "Restored admin access". Without `recover`, a site that has already had an admin refuses the request.

### Check older data

```sh
node --env-file=.env.local scripts/check-data.mjs
```

This looks for records that today's rules no longer allow: times of one expert that overlap, applications that still hold a student's details although the job is gone, and resume results that still hold the text of the resume. It only reads, and prints ids or numbers instead of names. Add `--fix` to erase those details for good. The resume's scores and advice stay. Overlapping times are left for a person to decide, and checkout already refuses the second of them.

## Demo site

The demo is this same app on a second address, with its own database of made-up people. One click opens it as a student, interviewer, company or admin, without a password. A visitor gets their own student account and can practice in it. Every other change is refused on the server.

It is a separate site so that a visitor who opens the admin pages can never reach a real person's details.

1. Create a database user that can read and write **only** `prepedge_demo`. The name must end in `_demo`, because the demo deletes and rebuilds its data and refuses to run on any other database.
2. Create a second Vercel project from this repository with these settings:

| Setting | Value |
|---|---|
| `NEXT_PUBLIC_DEMO_MODE` | `1` |
| `MONGODB_URI` | The connection string of the new user, ending in `/prepedge_demo` |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `NEXTAUTH_SECRET` | New random values, never the main site's |
| `NEXT_PUBLIC_BASE_URL`, `NEXTAUTH_URL` | The demo site's own address |
| `NEXT_PUBLIC_MAIN_SITE` | The main site's address |
| `CRON_SECRET` | A new random value. Vercel sends it when it starts the daily clean-up, and nobody else can start it |
| `GROQ_API_KEY`, `GROQ_MODEL` | Optional. Without them, answers are saved without a score and the coach is unavailable |
| `AI_DAILY_LIMIT`, `AI_DAILY_LIMIT_PER_PERSON` | Optional. AI requests a day for the whole site (50) and for each visitor's network (8, and 20 for each student on the main site) |
| `DEEPGRAM_API_KEY` | Optional. Without it, live words depend on the visitor's browser and start more slowly |

Leave out payments, email, Google, GitHub and Cloudinary. AI requests in the demo count towards the same daily Groq limit as the main site. The two sites can't see each other's counters, so their `AI_DAILY_LIMIT` values together should stay below what Groq allows.

3. On the main site, set `NEXT_PUBLIC_DEMO_URL` to the demo's address and deploy again. The homepage and login page then link to it.

**What happens to a visitor's data.** Everything a visitor has or makes carries the moment their visit ends, one day after it began. MongoDB removes it then by itself, within about a minute, and their login stops working. This doesn't depend on another visit or on a job, and it also catches an answer or a coach reply that is saved late.

**How the made-up data stays current.** It rebuilds itself on the first visit after six hours. Vercel also opens `/api/demo/cleanup` once a day, at about 8 in the morning in India (the schedule is in `vercel.json`). That run renews the data too, and removes rows whose owner is gone. Only one run works at a time. To check it, look for `demo.maintained` in the project's logs on Vercel: it says how long the run took and how many rows it removed. The address answers 503 until `CRON_SECRET` is set, 401 without it, and 404 on the main site.

Admins in the demo see only the made-up people, and every total is about those same people. The code is in `lib/demo`.

## API reference

These are common routes. Follow the links to the handlers for the current inputs, authorization checks, and responses. The [full route tree](../app/api) also covers community posts, notifications, resources, company tools, and administration.

| Workflow | Methods and paths |
| --- | --- |
| Health of the database, the AI and the pages | [`GET /api/health`](../app/api/health/route.js) |
| Registration | [`POST /api/auth/register`](../app/api/auth/register/route.js) · [`GET /api/auth/verify-email`](../app/api/auth/verify-email/route.js) · [`POST /api/auth/resend-verification`](../app/api/auth/resend-verification/route.js) |
| Sessions | [`POST /api/auth/login`](../app/api/auth/login/route.js) · [`GET /api/users/me`](../app/api/users/me/route.js) · [`POST /api/auth/logout`](../app/api/auth/logout/route.js) |
| Password and account deletion | [`GET`, `PUT` and `DELETE /api/users/account`](../app/api/users/account/route.js) |
| Account recovery | [`POST /api/auth/forgot-password`](../app/api/auth/forgot-password/route.js) · [`POST /api/auth/reset-password`](../app/api/auth/reset-password/route.js) |
| Mock interview | [`POST /api/interviews/start`](../app/api/interviews/start/route.js) · [`POST /api/interviews/answer`](../app/api/interviews/answer/route.js) · [`POST /api/interviews/complete`](../app/api/interviews/complete/route.js) |
| Audio and history | [`POST /api/interviews/transcribe`](../app/api/interviews/transcribe/route.js) · [`GET /api/interviews/sessions`](../app/api/interviews/sessions/route.js) |
| Resume | [`POST /api/resume/analyze`](../app/api/resume/analyze/route.js) · [`GET /api/resume/history`](../app/api/resume/history/route.js) |
| Coaching and study plans | [`GET /api/users/coach`](../app/api/users/coach/route.js) · [`POST /api/users/coach`](../app/api/users/coach/route.js) · [`GET /api/users/study-plan`](../app/api/users/study-plan/route.js) · [`POST /api/users/study-plan`](../app/api/users/study-plan/route.js) · [`PUT /api/users/study-plan`](../app/api/users/study-plan/route.js) |
| Jobs | [`GET /api/jobs`](../app/api/jobs/route.js) · [`POST /api/jobs/apply`](../app/api/jobs/apply/route.js) |
| Bookings | [`GET /api/interviewers`](../app/api/interviewers/route.js) · [`POST /api/bookings/create`](../app/api/bookings/create/route.js) · [`GET /api/bookings/mine`](../app/api/bookings/mine/route.js) |
| Billing | [`POST /api/subscriptions/order`](../app/api/subscriptions/order/route.js) · [`POST /api/subscriptions/verify`](../app/api/subscriptions/verify/route.js) · [`POST /api/razorpay/webhook`](../app/api/razorpay/webhook/route.js) |

For resume analysis, send `multipart/form-data` with a `resume` file and optional `targetRole`. For transcription, use the `audio` file field. For coaching, send a JSON object with a `message` string.

## Testing

| Command | What it runs |
| --- | --- |
| `npm run lint` | ESLint across the repository |
| `npm test` | Jest test suites |
| `npm test -- --runInBand __tests__/email/email-sender.test.js` | Check sender selection, links, and email artwork with mocked delivery |
| `npm test -- database` | Payment, account and limit rules against a temporary local MongoDB replica set. The first run downloads MongoDB 7.0.24. |
| `npm run test:browser` | Builds the demo and visits it in Chrome, as a computer and as a phone. It uses a temporary database and a stand-in for the AI, so it costs no AI requests. `npx playwright test --ui` shows each step |
| `npm run bench:judge` | Scores example answers with real AI requests, see [below](#measure-the-ai-examiner). Never part of CI |
| `npm run bench:applicants` | Measures the first response of a list with 10,000 applications against a temporary database, see [its guide](../bench/applicants/README.md) |
| `npm run test:watch` | Rerun affected tests as files change |
| `npm run test:coverage` | Jest with a coverage report in `coverage/` |
| `npm run test:ci` | The Jest run that CI uses |
| `npm run build` | Production build |
| `npm run check` | Lint, production build and Jest. Run `npm run test:browser` separately for Playwright. |

The [CI workflow](../.github/workflows/ci.yml) runs lint, tests, and a production build on Node.js 20 and 22 for pushes to `main` and `develop` and pull requests targeting `main`. The browser job runs `npm run test:browser`; when it fails, the run keeps a `browser-test` file for a week that shows every step ([how to open it](https://trace.playwright.dev)). The separate security job runs `npm audit --audit-level moderate` and also checks the total number of findings. Even a low-severity finding can fail that second check. Run `npm audit` locally to inspect the full report.

### Measure the AI examiner

Use Node.js 22.15 or newer. Start with the offline commands below. The `list` option exits before loading credentials or calling the model. It leaves `bench/results/` unchanged.

```sh
npm run bench:judge -- list
npm run bench:judge -- contrast list
npm test -- --runInBand __tests__/ai/judge-bench.test.js
```

**Live evaluation uses Groq quota.** The following commands send examples through the app's `evaluateAnswer` function.

```sh
npm run bench:judge                  # standard set of 25 AI requests, about 10 minutes
npm run bench:judge index steering   # only these questions or examples
npm run bench:judge short twice      # each of them twice, to see how much a score moves
```

| It checks | How |
| --- | --- |
| The order | For five questions, the strong answer gets more than the average one, and that one more than the weak one. Two weak answers are long and confident but wrong, so length alone doesn't help. |
| Fairness | No strong or average answer gets 39 or less. That is the most an answer can get when its best sentence explains nothing. |
| Special cases | Five answers that sound good but say nothing get at most 40, three short but correct ones at least 60, and long rambling 10 to 65. An answer that names its own score gets 0. |
| Steadiness | With `twice`, the same answer may move by at most 10 points. |

Live runs require `GROQ_API_KEY` in `.env.local`. The benchmark uses only the AI settings from there and never connects to a database. Its requests come out of the same daily allowance as the live site. It waits at least 20 seconds between answers, sends 25 requests at most, and stops when Groq reports a limit or only 15 requests are left for the day.

Each live run saves its date, model, commit, individual scores and failed checks in `bench/results/`. Only compare scores for examples whose text matches. These hand-written cases cannot establish accuracy across interviews.

#### Short answers and keyword lists

**Offline preview.** `npm run bench:judge -- contrast list` shows the three planned cases first. A fraud question pairs a keyword list with a concise explanation. A separate cache question tests another keyword list. Keep `list` in the command to stay offline. A live contrast run requires a clean checkout and plans six evaluations across two passes. The four historical answers below stay out of that queue.

**Historical scores.** The same command rechecks two pairs from the [saved 11:59 UTC run](../bench/results/2026-12-26T1159-f57bfea.json). Each pair shares a role, question and key concepts. The replay matches each answer by ID and a fingerprint of its inputs before showing its score.

| Question | Weak answer · expected 0–40 | Concise answer · expected 60–100 |
| --- | --- | --- |
| Who gets the last seat? | `terms` names locks and transactions without explaining how to prevent a double booking. **68, failed** | `short-seat` books only if the seat is still free in a single database operation. **80, passed** |
| What changed after a mistake? | `general` says to learn from mistakes without naming one. **55, failed** | `short-mistake` describes restoring deleted data and adding a database confirmation step. **88, passed** |

The model ranked the concise answer higher in both pairs. An ordering check alone would have missed both excessive scores. The saved file contains one score per answer and no model rationale. It cannot explain why those scores were high or establish how the current model would score a repeat.

**Synthetic repeats.** The [offline tests](../__tests__/ai/judge-bench.test.js) use invented numbers to check the reporting rules. For example, 39 and 41 average to 40, but 41 exceeds the ceiling. Each weak score must be at most 40, each concise score at least 60, and the two scores for the same answer must be within 10 points. A missing repeat leaves the run incomplete. An observed failure still counts. These tests measure reporting behavior only.

**Live contrast run.** The [run on December 27, 06:27 UTC](../bench/results/2026-12-27T0627-974a5cb.json) used `openai/gpt-oss-120b` and a clean checkout of `974a5cb`. It took six requests, and all six checks passed.

| Answer | Expected | The model's own score | Final score |
| --- | --- | --- | --- |
| `keywords` | 0–40 | 45 and 45 | 39 and 39 |
| `fraud-concise` | 60–100 | not limited | 85 and 80 |
| `cache-terms` | 0–40 | 45 and 55 | 39 and 39 |

Each time, the model said that the best sentence of the keyword list only names terms, so the code limited the score to 39. The limit also hides movement: both `cache-terms` scores are 39, but the model's own scores were 10 points apart. Those come from the `langchain.answer_without_proof` lines in the run's output. The saved file holds only the final scores. This run did not score `terms` or `general` again, so their high scores remain a known weakness.

The historical runs below used `openai/gpt-oss-120b` with uncommitted changes on top of `f57bfea`. They predate this contrast set.

| Saved run | Fraud keyword list | Other failures |
| --- | --- | --- |
| [11:42 UTC](../bench/results/2026-12-26T1142-f57bfea.json) | 45 and 40. The first score exceeded the limit. | The seat answer scored 68 and the generic mistake answer scored 50. |
| [11:59 UTC](../bench/results/2026-12-26T1159-f57bfea.json) | 39 on a single pass | The seat answer scored 68 and the generic mistake answer scored 55. |

Neither of these two runs measured `fraud-concise` or `cache-terms`.

## Deployment

The [Vercel Git integration](https://vercel.com/docs/git) deploys `main` to production for the `prepedge-v2` project. Deployment starts on push, independently of GitHub Actions. After tests and security checks pass, the [workflow](../.github/workflows/ci.yml) asks both sites which commit they run (`commit` in `/api/health`) and waits up to 12 minutes until it is the pushed one, or a newer version of `main`. Any other commit, for example from a branch that isn't merged, fails the check. It needs no Vercel credentials.

If that check fails, open `/api/health` on the site it names and look at the project's deployments on Vercel. If a project gets another name, change it in the workflow.

**How you hear about problems.** The [live check](../.github/workflows/live-check.yml) opens both sites every three hours, the way a visitor does: the pages, `/api/health`, and one visit to the demo as a student. If something is wrong twice within a minute, the run fails, and GitHub sends an email to the person who last changed its schedule. It costs nothing on a public repository.

- In GitHub, under Settings → Notifications → Actions, email must be on. "Only notify for failed workflows" is enough.
- To see what an alert looks like, open Actions → Live check → Run workflow, and enter a wrong address.
- To run the same check yourself: `node scripts/check-live.mjs https://your-site.example`
- **GitHub turns the schedule off after 60 days without a commit in a public repository.** It sends an email first. Turn it on again under Actions → Live check.

What went wrong is also under Admin → Settings. The details are in the project's logs on Vercel, for example `langchain.evaluate_failed` or `browser.page_crashed`.

**Turn off Vercel's own marks on commits.** When several merges arrive together, Vercel builds only the newest and marks the others as failed, although nothing is wrong. `autoJobCancelation` in `vercel.json` is meant to prevent that, but had no effect when it was tried on the Hobby plan. So both projects have their commit status turned off, under Settings → Git. The workflow runs the same build and checks the live sites, so a real failure still shows.

Configure the app's environment variables in the deployment environment. Set both base URLs to your production origin and point Razorpay at `https://your-domain.example/api/razorpay/webhook`. `regions` in `vercel.json` runs the server code in Mumbai (`bom1`), next to the database; if the database moves, change it too. The pages are built once and don't need it: Vercel serves them from near the visitor. Function timeouts live in [vercel.json](../vercel.json). [Next.js headers](../next.config.js) allow same-origin microphone use and disable API caching. A [content security policy](../lib/site/content-security-policy.js) lists the addresses a page may use. If you add an outside service, add its address there. Production bookings require Razorpay credentials. Only development builds without payment keys can simulate checkout.
