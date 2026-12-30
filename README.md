# <img src="app/icon.svg" width="40" align="top" alt=""> PrepEdge

**Practice job interviews by voice or text. Get feedback, try the same question again and compare both answers.**

[**Try the demo, no sign-up**](https://prepedge-demo.vercel.app/demo) · [60-second walkthrough](https://prepedge-v2.vercel.app/walkthrough.mp4) · [Live site](https://prepedge-v2.vercel.app) · [Results](#measured-results) · [Hard problems](#hard-problems) · [How it works](#how-it-works) · [Tests](#tests)

<a href="https://prepedge-demo.vercel.app/demo">
  <picture>
    <source media="(max-width: 600px)" srcset="docs/assets/readme/sample-mobile.png">
    <img src="docs/assets/readme/sample.png" alt="Sample comparison for a slow mobile page. The first answer scores 58 and the retry scores 83, up 25 points." width="100%">
  </picture>
</a>

**Sample comparison · 58 → 83.** The first answer suggests smaller images and caching. The retry explains how the student found the bottleneck and measured the fix. The demo uses [prewritten answers](lib/demo/rounds.js) and [example scores](lib/demo/mode.js).

**Why only 58 counts.** I [store retries alongside the first answer](app/api/interviews/answer/route.js) so students can see what changed after feedback. Only the first attempt contributes to the round average. [See the scoring tests](__tests__/practice/practice-retry-database.test.js).

## See it in one minute

<details>
<summary>Read the captioned walkthrough as text</summary>

**0:00 · The question**
In the sample comparison, a page takes six seconds to load on a phone. The student suggests smaller images and caching. The feedback asks how they would find the bottleneck and measure the improvement.

**0:15 · The retry**
A trace on a simulated slow phone reveals a large banner and charts blocking the first paint. After resizing the banner and deferring the charts, the student repeats the test on the same profile. In this example, load time drops from 5.8 to 2.1 seconds. Problem solving gains 44 points because the retry shows both the diagnosis and the result. The sample score rises from 58 to 83. Only the original 58 counts toward the round average.

**0:30 · Next practice**
The dashboard compares four skills. Communication is lowest at 48%, so PrepEdge suggests a behavioral mock to practice telling a short story.

**0:42 · Hiring**
Applicants can choose to share their practice average. Partially answered rounds can contribute to it.

**0:45 · The company API**
With 10,000 synthetic applications, sending 20 rows and a summary reduced the first response from 5,112,279 to 10,748 bytes of uncompressed JSON. The first 20 records and all six stage counts matched the full list.

</details>

1. Open the [demo](https://prepedge-demo.vercel.app/demo) and select **View a sample comparison**. Scroll down to read both answers and the feedback. This works without a microphone or a live AI request.
2. To practice, return to the [demo menu](https://prepedge-demo.vercel.app/demo) and select **Try an interview**. Answer a question, then select **Try again** and add a concrete example.
3. Explore the other workspaces as an interviewer, a company or an admin.

Everyone in the demo is made up, and it has its own database. You get your own student account, so nobody else can change it.

## What it does

| | |
| --- | --- |
| ![The practice room shows live speech in yellow](docs/assets/readme/live-words.webp) | ![Feedback on both sample answers. The retry identifies the banner and charts that blocked the first paint, then repeats the test.](docs/assets/readme/feedback.png) |
| **Speak or type.** Edit the transcript before submitting. [Watch a separate voice practice example (GIF)](docs/assets/readme/demo.gif). | **Compare feedback.** See what worked in each answer, which points you added and what to try next. |
| ![The student dashboard with scores, the weakest skill and a weekly goal](docs/assets/readme/dashboard.webp) | ![A company reviewing candidates](docs/assets/readme/company.webp) |
| **See what to work on.** The dashboard tracks four skills and suggests practice for the weakest one. | **Hiring in the same place.** Companies post jobs, review candidates and move them through each stage. |

There is also a resume review, an AI coach, study plans, a community, paid expert sessions and an admin workspace.

## Measured results

| What changed | Before | After |
| --- | --- | --- |
| **Round trip to the database on the live site,** after moving the code next to the database | 213 ms | about 2 ms |
| **Data loaded for a student with 500 interviews,** after letting the database add up the numbers | 4.3 MB | 10 KB |
| **First words from the AI coach,** after showing the reply while it is written | about 2 s | 0.3 to 0.8 s |
| **First live words while a student speaks,** after connecting early and through a nearer address | about 2.7 s | about 1 s |
| **[First response for 10,000 synthetic applications](bench/applicants/README.md)** after returning the newest 20 and a summary for all 10,000 | 5.11 MB | 10.75 KB |
| **AI requests for a study plan,** after joining two steps into one | 2 | 1 |
| **Server requests when the dashboard opens,** after removing a login check that nothing used | 6 | 4 |
| **JavaScript the student dashboard starts with,** after loading the chart library only when there are scores to draw | 359 KB | 265 KB |

Run `npm run bench:applicants` to reproduce the **99.79% reduction in uncompressed JSON bytes** for the first response. The [benchmark](bench/applicants/README.md) checks the first 20 records in order, the total and all six stage counts against the full list. It doesn’t measure request latency.

The 500 interviews were also synthetic. The coach and speech timings are estimates from a few local runs in India.

## Hard problems

**The code was on the wrong side of the world.** Pages felt slow although the queries were simple. A health check showed why: the server ran in Washington and the database is in Mumbai, so each round trip to the database took 213 ms. One line of configuration moved the code to Mumbai.
[`vercel.json`](vercel.json) · [`health/route.js`](app/api/health/route.js)

**One hour, one student, one payment.** Two students could each start paying for 10:00 to 11:00 and 10:15 to 11:15, because each request checked only its own time and both checks passed before either had saved. Now every change to an expert's times is a database transaction that also writes to the expert's own record. Two of them can't run side by side: MongoDB undoes one, and it starts again and sees what the first one saved. The whole hour is checked once more when the money arrives, and a payment that comes too late is marked for a refund.
[`booking-payments.js`](lib/bookings/booking-payments.js) · [`transaction.js`](lib/transaction.js) · [`payments-database.test.js`](__tests__/payments/payments-database.test.js)

**Half a reply looked like a whole one.** The coach's reply is sent while it is written. When the connection dropped, the AI library ended normally, as if nothing was missing. A reply now counts only if the model says it finished. Otherwise the student's message goes back in the box and doesn't use up their allowance.
[`langchain.js`](services/langchain.js) · [`coach/route.js`](app/api/users/coach/route.js)

**AI scores that can be trusted a little more.** Long answers sometimes got a basic estimate instead of an AI score. The model now has to reply in a strict format with limited reasoning, and an unreadable reply is asked for once more. Nonsense is set to zero by code, because the model was too polite. So is an answer that tells the examiner which score to give. When the AI is unavailable, the answer is saved without a number and scored later, because fixed rules gave a list of keywords more than a good story.
[`langchain.js`](services/langchain.js) · [`answer-scoring.test.js`](__tests__/ai/answer-scoring.test.js)

**How well does the AI score answers?** In a saved evaluation of 25 example answers, the model ranked the strong, average and weak answers in the expected order for all five questions. Two shallow answers still exceeded the 40-point limit. A list of technical terms earned 68 and a generic answer about mistakes earned 55. The [evaluation notes](docs/setup.md#short-answers-and-keyword-lists) explain the limitations of that run.

In a later check, two keyword-only answers scored 39 both times, including one on a question written after the rules were finished. Without the 39-point limit in the code, the model would have given them 45 to 55. A short, correct answer kept its 85 and 80. Three answers are a small sample, and the two misses above were not scored again.
[`bench/judge`](bench/judge) · [`answer-proof.js`](lib/ai/answer-proof.js) · [saved result](bench/results/2026-12-26T1159-f57bfea.json) · [later check](bench/results/2026-12-27T0627-974a5cb.json) · [how to run it](docs/setup.md#measure-the-ai-examiner)

**Live words that don't depend on the browser.** The first version used the browser's own speech service. In Brave it showed nothing, because Brave has no cloud speech service and the code hid the error. The recorder now streams its sound to Deepgram, with the browser's service as a backup and a clear message if both fail. The real key never leaves the server.
[`live-words.js`](components/practice/live-words.js) · [`live-token/route.js`](app/api/interviews/live-token/route.js)

**A public demo with an open admin page.** Anyone can open the demo as an admin, so it runs as a second site with its own database. The server refuses every change that isn't on a short list, and one test calls every route that accepts changes to prove it. The made-up data renews itself, so its dates never go stale.
[`lib/demo`](lib/demo) · [`demo-database.test.js`](__tests__/demo/demo-database.test.js)

## How it works

```mermaid
flowchart LR
    B["Browser<br/>React 19"] -->|"answers, bookings, jobs"| A["Next.js 16 on Vercel<br/>pages and 60 API routes"]
    A --> M[("MongoDB")]
    A -->|"scores, questions, transcripts"| G["Groq<br/>language model and Whisper"]
    A -->|"orders"| R["Razorpay"]
    R -->|"webhook"| A
    A -->|"asks for a 30-second pass"| D["Deepgram"]
    B <-->|"live words"| D
```

The app is one Next.js project written in JavaScript, with Mongoose for the database, LangChain for the AI calls and Tailwind CSS for the design. The 3D room was made in Blender and is served as pictures, so visitors download no 3D code.

## Run it locally

You need Node.js 22. The database is included: a temporary one with made-up people, which is gone when you stop the app.

```sh
git clone https://github.com/GitRohanM/PrepEdge-v2.git
cd PrepEdge-v2
npm ci
npm run dev:local   # http://localhost:3000, and it prints the logins to use
```

Add a free [Groq](https://console.groq.com) key as `GROQ_API_KEY` in `.env.local` to get AI scores. To use your own database and services instead, copy `.env.example` to `.env.local`, fill it in and start `npm run dev`.

The [setup guide](docs/setup.md) explains each setting, along with email, sign-in providers, payments, the API and deployment.

## Tests

The [CI run on `main` at `f1fcedf`](https://github.com/GitRohanM/PrepEdge-v2/actions/runs/51975648226) passed **799 Jest tests across 75 suites** and **23 Playwright browser tests**. The [workflow](.github/workflows/ci.yml) runs the same Jest suite on Node.js 20 and 22.

- `npm run check` runs lint, the production build and **Jest**. The [booking tests](__tests__/payments/payments-database.test.js) use a temporary MongoDB replica set to check what happens when two people try to book overlapping times.
- `npm run test:browser` builds the demo and runs **Playwright** separately. It checks [interview practice](e2e/visit.spec.js) on desktop and emulated mobile, including slow first loads, microphone permission denial and retries. It also opens [every role’s workspace](e2e/pages.spec.js) on desktop. A local stand-in supplies the AI responses.

The [testing guide](docs/setup.md#testing) covers local Chrome, MongoDB and the separate benchmarks.

## Where things are

| Folder | What is inside |
| --- | --- |
| [`app/`](app) | Pages and API routes |
| [`components/`](components) | The practice round, the workspaces and shared parts |
| [`lib/`](lib) | Rules and data, one folder per subject: [accounts](lib/accounts), [practice](lib/practice), [AI](lib/ai), [bookings](lib/bookings), [payments](lib/payments), [hiring](lib/hiring), [demo](lib/demo) and more |
| [`services/langchain.js`](services/langchain.js) | Every language model call |
| [`__tests__/`](__tests__) | Jest tests, in the same folders as `lib/` |
| [`e2e/`](e2e) | Playwright tests and the local demo server |
| [`bench/`](bench) | Measures the AI scores and the applicant list, with saved results |
| [`tools/interview-room/`](tools/interview-room) | Builds the 3D room pictures |
| [`docs/`](docs) | [Setup guide](docs/setup.md) |

## Known limits

- The free AI plan allows a limited number of requests a day. Each visitor gets a part of it, and some is kept for new ones. After that, answers are saved and can be scored the next day.
- Payments run in Razorpay's test mode, so no real money moves.
- Refunds are started by hand in Razorpay. Admins see a list of the ones to send, and the app updates the plan or booking by itself once the money is back.
- Older versions of Safari record in a format that can't be streamed, so they show only the final transcript.

## License

All rights reserved.
