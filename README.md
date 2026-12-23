# PrepEdge

**Practice an interview out loud, see what was weak, answer again and watch your score change.**

[**Open the live site**](https://prepedge-v2.vercel.app) · [How it works](#how-it-works) · [Hard problems](#hard-problems) · [Run it locally](#run-it-locally)

![A weak answer scores 41. The student answers again by voice, the words appear live, and the new answer scores 86.](docs/assets/readme/demo.gif)

<sub>Recorded in the real app with example answers and scores.</sub>

PrepEdge is a full-stack web app for people preparing for job interviews. Students practice with AI feedback, book sessions with experts and apply for jobs. Experts, companies and admins each have their own workspace.

## What it does

| | |
| --- | --- |
| ![The practice room while a student speaks, with their words in yellow](docs/assets/readme/live-words.webp) | ![Two answers compared as 3D score blocks, with the change in each skill](docs/assets/readme/compare.webp) |
| **Speak or type.** Words appear live while you talk. An accurate transcript follows, and you can edit it before you submit. | **Try again and compare.** The first answer never changes and still decides the score, so nobody can raise their average by retrying. |
| ![The student dashboard with scores, the weakest skill and a weekly goal](docs/assets/readme/dashboard.webp) | ![A company reviewing candidates](docs/assets/readme/company.webp) |
| **See what to work on.** The dashboard tracks four skills and suggests practice for the weakest one. | **Hiring in the same place.** Companies post jobs, review candidates and move them through each stage. |

There is also a resume review, an AI coach, study plans, a community, paid expert sessions and an admin workspace.

## How it works

```mermaid
flowchart LR
    B["Browser<br/>React 19"] -->|"answers, bookings, jobs"| A["Next.js 16 on Vercel<br/>pages and 58 API routes"]
    A --> M[("MongoDB")]
    A -->|"scores, questions, transcripts"| G["Groq<br/>language model and Whisper"]
    A -->|"orders"| R["Razorpay"]
    R -->|"webhook"| A
    A -->|"asks for a 30-second pass"| D["Deepgram"]
    B <-->|"live words"| D
```

The app is one Next.js project written in JavaScript, with Mongoose for the database, LangChain for the AI calls and Tailwind CSS for the design. The 3D room was made in Blender and is served as pictures, so visitors download no 3D code.

## Hard problems

**Live words that don't depend on the browser.** The first version used the browser's own speech service. In Brave it showed nothing, because Brave has no cloud speech service and the code hid the error. The recorder now streams its sound to Deepgram, with the browser's service as a backup and a clear message if both fail. Older versions of Safari record in a format that can't be streamed, so they show only the final transcript. The real key never leaves the server.
[`live-words.js`](components/practice/live-words.js) · [`live-token/route.js`](app/api/interviews/live-token/route.js)

**AI scores that can be trusted a little more.** Long answers sometimes got a basic estimate instead of an AI score. The model now has to reply in a strict format with limited reasoning, and an unreadable reply is asked for once more. Nonsense is set to zero by code, because the model was too polite. Estimates are labelled and never compared with AI scores.
[`langchain.js`](services/langchain.js) · [`answer-scoring.test.js`](__tests__/answer-scoring.test.js)

**One slot, one booking, one payment.** A slot is held on the server before payment starts. The browser and the payment webhook can both report the same payment, so each change only applies if the booking is still in the expected state.
[`booking-payments.js`](lib/booking-payments.js) · [`payments-database.test.js`](__tests__/payments-database.test.js)

**An answer that survives a refresh.** Every step of a round goes through one reducer, so two steps can't be active at once. The unfinished answer is kept in the browser until it is submitted.
[`round.js`](components/practice/round.js)

## Run it locally

You need Node.js 22, a MongoDB database and a free [Groq](https://console.groq.com) key.

```sh
git clone https://github.com/GitRohanM/PrepEdge-v2.git
cd PrepEdge-v2
npm ci
cp .env.example .env.local   # then fill in your own values
npm run dev                  # http://localhost:3000
```

The [setup guide](docs/setup.md) explains each setting, along with email, sign-in providers, payments, the API and deployment.

## Tests

```sh
npm run check   # lint, build, then every test
```

More than 320 tests cover the pages, the API and the rules for payments, accounts and scoring. Some run against a real temporary MongoDB. GitHub Actions runs them on Node.js 20 and 22 for every pull request to `main`, together with a security audit.

## Where things are

| Folder | What is inside |
| --- | --- |
| [`app/`](app) | Pages and API routes |
| [`components/`](components) | The practice round, the workspaces and shared parts |
| [`lib/`](lib) | Database models, login, payments, bookings and plan rules |
| [`services/langchain.js`](services/langchain.js) | Every language model call |
| [`__tests__/`](__tests__) | Tests |
| [`docs/`](docs) | [Setup guide](docs/setup.md) and [redesign plan](docs/redesign-plan.md) |

## Known limits

- The free AI plan allows a limited number of requests a day, shared by all visitors. After that, scores become labelled estimates.
- Refunds are handled by hand.

## License

All rights reserved.
