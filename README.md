# PrepEdge v2

Practice a mock interview by voice or text, review feedback on each answer, and turn completed sessions into a study plan. PrepEdge also connects candidates with interviewers for one-on-one sessions and with companies hiring for open roles.

[Local setup](#local-setup) · [Configuration](#configuration) · [Project structure](#project-structure) · [API reference](#api-reference) · [Testing](#testing) · [Deployment](#deployment)

[![PrepEdge landing page with a mock frontend interview, voice transcript, and feedback](docs/assets/screenshots/landing-v2.png)](docs/assets/screenshots/landing-v2.png)

## What you can do

| Workspace | Main workflows |
| --- | --- |
| [Student](app/dashboard) | Practice mock interviews, review scores, analyze a resume, ask the AI coach for feedback, and generate a study plan. Browse resources, join discussions, book interviews, and apply for jobs. |
| [Interviewer](app/interviewer) | Set service prices and durations, publish available slots, manage bookings, and update a professional profile. |
| [Company](app/company) | Post jobs, review applicants, update application statuses, and manage the company profile. |
| [Admin](app/admin) | Review activity and analytics, approve interviewers, manage accounts and questions, moderate jobs, and check integration settings. |

**How practice works.** Choose a role, difficulty, question type, and session length. PrepEdge looks for matching questions in MongoDB and generates any missing questions through the AI service. After each answer, you can review feedback, strengths, and areas to improve. Completed sessions feed the history and analytics views.

**Plans.** Free accounts include five mock interviews and three resume analyses per month, plus ten coach messages per day. Pro and Elite add persistent coach memory and a seven-day study plan based on completed interviews. Complete at least one interview before generating a plan. See [plan definitions](lib/plans.js) for pricing and limits.

## Local setup

Use **Node.js 22** with npm, Git, and either a local MongoDB server or an Atlas cluster. CI also tests Node.js 20. The locked Mongoose version requires at least Node.js 20.19.0.

For a first look, install dependencies and run `npm run dev`. Open [the landing page](http://localhost:3000) and choose **Try a demo**. Follow the configuration steps below to save sessions and receive personalized feedback.

### 1. Clone and install

```sh
git -c safe.directory=D:/Learning-Workspace/PrepEdge/PrepEdge clone https://github.com/GitRohanM/PrepEdge-v2.git
cd PrepEdge-v2
npm ci
```

### 2. Configure the app

Copy [`.env.example`](.env.example) to `.env.local` in the repository root. If you already have a configured `.env` or `.env.local`, update it in place. Values in `.env.local` override matching entries in `.env` during development.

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
| `MONGODB_URI` | Your connection string, for example `mongodb://127.0.0.1:27017/prepedge` for a local database |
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

The health endpoint checks MongoDB only. A successful response does not verify email, OAuth, payments, or AI credentials.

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

The [shared template](lib/email-template.js) includes HTML and plain text. Its coach illustration loads from a public GitHub URL pinned to a commit, so local email previews work before deployment without image attachments. If the repository becomes private, move the image to a public host and update `coachUrl`. The action button and expiry remain readable when remote images are blocked.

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

Register and verify the account first. From a local API client, send a JSON body with the registered `email` and a `secret` matching your server's `ADMIN_SECRET` to [`POST /api/admin/make-admin`](app/api/admin/make-admin/route.js). Sign in again and open [the admin panel](http://localhost:3000/admin).

## Project structure

PrepEdge runs the React 19 interface and server routes in one Next.js 16 App Router application. The UI uses Tailwind CSS, Radix UI, Framer Motion, Lucide, and Recharts.

| Location | Responsibility |
| --- | --- |
| [`app/`](app) | Public pages, authentication, and the four workspaces |
| [`components/`](components) | Landing page sections, layouts, shared UI, and visual effects |
| [`app/api/`](app/api) | Route handlers for accounts, interviews, bookings, hiring, and billing |
| [`lib/`](lib) | Mongoose models, database access, JWT and NextAuth authentication, validation, rate limits, email, and plan rules |
| [`services/langchain.js`](services/langchain.js) | Groq model calls, structured responses, question generation, evaluation, resume analysis, coaching, and study plans |
| [`public/`](public) | Logos, landing page imagery, and [technical diagrams](public/diagrams.html) |
| [`__tests__/`](__tests__) | Jest and React Testing Library suites |
| [`docs/`](docs) | [Architecture diagrams](docs/ARCHITECTURE.md), design notes, and screenshots |

The [resume analysis route](app/api/resume/analyze/route.js) accepts a text-based PDF or TXT file up to 2 MB. It extracts the text and saves the analysis and up to 5,000 characters of resume text in MongoDB. Cloudinary handles profile photos. The [notification bell](components/ui/notification-bell.jsx) checks for updates every 30 seconds.

## API reference

These are common routes. Follow the links to the handlers for the current inputs, authorization checks, and responses. The [full route tree](app/api) also covers community posts, notifications, resources, company tools, and administration.

| Workflow | Methods and paths |
| --- | --- |
| Database health | [`GET /api/health`](app/api/health/route.js) |
| Registration | [`POST /api/auth/register`](app/api/auth/register/route.js) · [`GET /api/auth/verify-email`](app/api/auth/verify-email/route.js) · [`POST /api/auth/resend-verification`](app/api/auth/resend-verification/route.js) |
| Sessions | [`POST /api/auth/login`](app/api/auth/login/route.js) · [`GET /api/auth/me`](app/api/auth/me/route.js) · [`POST /api/auth/logout`](app/api/auth/logout/route.js) |
| Account recovery | [`POST /api/auth/forgot-password`](app/api/auth/forgot-password/route.js) · [`POST /api/auth/reset-password`](app/api/auth/reset-password/route.js) |
| Mock interview | [`POST /api/interviews/start`](app/api/interviews/start/route.js) · [`POST /api/interviews/answer`](app/api/interviews/answer/route.js) · [`POST /api/interviews/complete`](app/api/interviews/complete/route.js) |
| Audio and history | [`POST /api/interviews/transcribe`](app/api/interviews/transcribe/route.js) · [`GET /api/interviews/sessions`](app/api/interviews/sessions/route.js) |
| Resume | [`POST /api/resume/analyze`](app/api/resume/analyze/route.js) · [`GET /api/resume/history`](app/api/resume/history/route.js) |
| Coaching and study plans | [`GET /api/users/coach`](app/api/users/coach/route.js) · [`POST /api/users/coach`](app/api/users/coach/route.js) · [`GET /api/users/study-plan`](app/api/users/study-plan/route.js) |
| Jobs | [`GET /api/jobs`](app/api/jobs/route.js) · [`POST /api/jobs/apply`](app/api/jobs/apply/route.js) |
| Bookings | [`GET /api/interviewers`](app/api/interviewers/route.js) · [`POST /api/bookings/create`](app/api/bookings/create/route.js) · [`GET /api/bookings/mine`](app/api/bookings/mine/route.js) |
| Billing | [`POST /api/subscriptions/order`](app/api/subscriptions/order/route.js) · [`POST /api/subscriptions/verify`](app/api/subscriptions/verify/route.js) · [`POST /api/razorpay/webhook`](app/api/razorpay/webhook/route.js) |

For resume analysis, send `multipart/form-data` with a `resume` file and optional `targetRole`. For transcription, use the `audio` file field. For coaching, send a JSON object with a `message` string.

## Testing

| Command | What it runs |
| --- | --- |
| `npm run lint` | ESLint across the repository |
| `npm test` | Jest test suites |
| `npm test -- --runInBand __tests__/email-sender.test.js` | Check sender selection, links, and email artwork with mocked delivery |
| `npm test -- database` | Payment, account and limit rules against a temporary local MongoDB. The first run downloads MongoDB 7.0.24. |
| `npm run test:watch` | Rerun affected tests as files change |
| `npm run test:coverage` | Jest with a coverage report in `coverage/` |
| `npm run test:ci` | Noninteractive Jest run with coverage |
| `npm run build` | Production build |
| `npm run check` | Lint, build, then test |

The [CI workflow](.github/workflows/ci.yml) runs lint, coverage tests, and a production build on Node.js 20 and 22 for pushes to `main` and `develop` and pull requests targeting `main`. The separate security job runs `npm audit --audit-level moderate` and also checks the total number of findings. Even a low-severity finding can fail that second check. Run `npm audit` locally to inspect the full report.

## Deployment

The [Vercel Git integration](https://vercel.com/docs/git) deploys `main` to production for the `prepedge-v2` project. Deployment starts on push, independently of GitHub Actions. After tests and security checks pass, the [workflow](.github/workflows/ci.yml) checks Vercel's commit status for the exact pushed SHA using GitHub's built-in read-only token. No Vercel credentials are needed in GitHub Actions.

If verification times out, check that the Vercel project is connected to this repository, tracks `main`, and posts commit statuses. If the project is renamed, update the project slug in the workflow's status filter.

Configure the app's environment variables in the deployment environment. Set both base URLs to your production origin and point Razorpay at `https://your-domain.example/api/razorpay/webhook`. Function timeouts live in [vercel.json](vercel.json). [Next.js headers](next.config.js) allow same-origin microphone use and disable API caching. Production bookings require Razorpay credentials. Only development builds without payment keys can simulate checkout.

## Contributing

Create a feature branch, run `npm run check`, and open a pull request describing the affected workflows. Include before and after screenshots for visual changes.

## License

All rights reserved.
