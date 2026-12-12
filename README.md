<p align="center">
  <img src="public/logo-active.png" alt="PrepEdge" width="84" />
</p>

# PrepEdge v2

PrepEdge helps candidates practice interviews, review feedback, and prepare for a target role. Candidates can also book a session with an interviewer or apply to jobs posted by companies.

This repository starts with the existing PrepEdge application and tracks its redesign.

[Local setup](#local-setup) · [Configuration](#configuration) · [Project structure](#project-structure) · [API reference](#api-reference) · [Testing](#testing) · [Screenshots](#screenshots)

## What you can do

| Workspace | Main workflows |
| --- | --- |
| [Student](app/dashboard) | Practice mock interviews, review scores, analyze a resume, ask the AI coach for feedback, and generate a study plan. Browse resources, join discussions, book interviews, and apply for jobs. |
| [Interviewer](app/interviewer) | Set service prices and durations, publish available slots, manage bookings, and update a professional profile. |
| [Company](app/company) | Post jobs, review applicants, update application statuses, and manage the company profile. |
| [Admin](app/admin) | Review platform metrics, manage users and interview questions, moderate jobs, and view settings. |

**How practice works.** Choose a role, difficulty, question type, and session length. PrepEdge looks for matching questions in MongoDB and generates any missing questions through the AI service. After each answer, you can review feedback, strengths, and areas to improve. Completed sessions feed the history and analytics views.

**Plans.** Free accounts include five mock interviews and three resume analyses per month, plus ten coach messages per day. Pro and Elite add persistent coach memory and a seven-day study plan based on completed interviews. Complete at least one interview before generating a plan. See [plan definitions](lib/plans.js) for pricing and limits.

## Local setup

Use **Node.js 20 or newer** with npm, Git, and a running MongoDB instance or Atlas cluster. The locked LangChain packages require Node.js 20 or newer.

### 1. Clone and install

```sh
git clone https://github.com/GitRohanM/PrepEdge-v2.git
cd PrepEdge-v2
npm ci
```

### 2. Configure the app

Copy [`.env.example`](.env.example) to `.env.local` in the repository root.

```powershell
# PowerShell
Copy-Item .env.example .env.local
```

```sh
# macOS or Linux
cp .env.example .env.local
```

Set the values below in `.env.local`. Remove unused provider credentials from the copy so the app does not try to use sample keys. Keep real credentials out of version control.

| Variable | Local value |
| --- | --- |
| `MONGODB_URI` | Your connection string, for example `mongodb://127.0.0.1:27017/prepedge` for a local database |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `NEXTAUTH_SECRET`, `ADMIN_SECRET` | A separate random value for each secret |
| `NEXTAUTH_URL`, `NEXT_PUBLIC_BASE_URL` | `http://localhost:3000` for both |
| `GROQ_API_KEY` | Your Groq key for AI features and audio transcription |

Run this command once per secret and copy each result into its own variable.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

**Before registering with email and password**, configure Resend or Gmail in the [configuration table](#configuration). Password login requires a verified email address. Without a mail provider, the app logs the delivery attempt locally and the verification link never reaches your inbox.

### 3. Start and verify

```sh
npm run dev
```

Open [PrepEdge](http://localhost:3000) and check [the health endpoint](http://localhost:3000/api/health). A healthy database returns HTTP 200 with `status` set to `ok`. If you get HTTP 503, check the database connection string and network access, then restart the dev server.

[Create a student account](http://localhost:3000/signup), follow the verification link, and [sign in](http://localhost:3000/login). You can start a mock interview with an empty question bank. Skip `npm run seed` and `npm run seed:demo`. Their target files are absent from this checkout.

## Configuration

Configure the integrations you plan to use. Restart the development server after editing `.env.local`.

| Feature | Environment variables |
| --- | --- |
| Verification, password resets, and booking email | Resend uses `RESEND_API_KEY` and `EMAIL_FROM`. Gmail uses `EMAIL_USER` and `EMAIL_PASS`. The mailer tries Resend first. |
| Google or GitHub sign-in | `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, or `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` |
| Razorpay payments | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. Use test keys locally. |
| Booking calendar events and Meet links | Google client credentials plus `GOOGLE_CALENDAR_REFRESH_TOKEN`. Optional `GOOGLE_CALENDAR_ID` defaults to `primary`. |
| Cloudinary profile photos | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and optional `CLOUDINARY_FOLDER` |
| Hourly rate limits | `CONTACT_RATE_LIMIT_PER_HOUR`, `AI_RATE_LIMIT_PER_HOUR`, and `WHISPER_RATE_LIMIT_PER_HOUR` |

The calendar and transcription limit variables are read by the code but are absent from the example file. Add them to your local configuration as needed.

### First administrator

Register and verify the account first. From a local API client, send a JSON body with the registered `email` and a `secret` matching your server's `ADMIN_SECRET` to [`POST /api/admin/make-admin`](app/api/admin/make-admin/route.js). Sign in again and open [the admin panel](http://localhost:3000/admin).

## Project structure

PrepEdge runs the React 18 interface and server routes in one Next.js 14 App Router application. The UI uses Tailwind CSS, Radix UI, Framer Motion, Lucide, and Recharts.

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
| Registration | [`POST /api/auth/register`](app/api/auth/register/route.js) · [`GET /api/auth/verify-email`](app/api/auth/verify-email/route.js) |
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
| `npm run lint` | Next.js lint checks |
| `npm test` | Jest test suites |
| `npm run test:coverage` | Jest with a coverage report in `coverage/` |
| `npm run test:ci` | Noninteractive Jest run with coverage |
| `npm run build` | Production build |
| `npm run check` | Lint, build, then test |

## Deployment

The [GitHub Actions workflow](.github/workflows/ci.yml) runs checks on pushes to `main` and `develop` and on pull requests targeting `main`. Its test matrix includes Node.js 18 and 20. The Node.js 18 job is below the minimum declared by the locked LangChain packages.

After the test and security jobs pass on a push to `main`, the workflow attempts a production deployment to Vercel. It reads `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` from GitHub Actions secrets.

Configure the app's environment variables in the deployment environment. Set both base URLs to your production origin and point Razorpay at `https://your-domain.example/api/razorpay/webhook`. Review [`vercel.json`](vercel.json) before deploying. Its coach and study plan timeout entries omit the `users/` path segment, and its permissions policy disables microphone access.

## Screenshots

These images show the application at the start of the redesign.

[![PrepEdge landing page](docs/assets/screenshots/landing.png)](docs/assets/screenshots/landing.png)

| Student dashboard | Mock interview |
| --- | --- |
| [![Student dashboard](docs/assets/screenshots/dashboard.png)](docs/assets/screenshots/dashboard.png) | [![Mock interview setup](docs/assets/screenshots/interview.png)](docs/assets/screenshots/interview.png) |
| **Resume analysis** | **AI coach** |
| [![Resume analysis](docs/assets/screenshots/resume-analysis.png)](docs/assets/screenshots/resume-analysis.png) | [![AI coach conversation](docs/assets/screenshots/coach.png)](docs/assets/screenshots/coach.png) |

## Redesign roadmap

Suggested priorities for the redesign, based on the existing application.

- [ ] Review the landing page, sign-up, and first interview together so a new student can reach their first scorecard easily.
- [ ] Standardize navigation, forms, and loading and error states across all four workspaces.
- [ ] Check keyboard navigation, contrast, and small-screen layouts for the interview and dashboard flows.
- [ ] Refresh the screenshots as each redesigned workflow ships.

## Contributing

Create a feature branch, run `npm run check`, and open a pull request describing the affected workflows. Include before and after screenshots for visual changes.

## License

All rights reserved.
