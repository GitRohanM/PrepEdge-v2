# PrepEdge plan · a 3D, production-ready portfolio project

**Goal.** Make PrepEdge the project that gets remembered in an interview. An interviewer should see something striking in five seconds, use it within a minute, and find solid engineering when they ask how it works.

**The signature idea: the 3D Interview Studio.** The flat illustration on the homepage becomes a small 3D interview desk. The same desk appears when a student practises, where the microphone reacts to their real voice. At the end, their skills become a 3D sculpture that grows when they improve an answer. The 3D always shows something about the interview, so it is more than decoration.

**Status, 22 December 2026.** Step 1 is released. It still needs the owner actions listed in that step. The Step 3 homepage is built on a branch with a new look, described below. The other steps have not started. The [baseline report](redesign-baseline.md) records what was tested before this plan. This version replaces the earlier browser-only prototype plan, which stays in [Git history](https://github.com/GitRohanM/PrepEdge-v2/blob/3fcdeab/docs/redesign-plan.md). The P0–P6 labels in the baseline belong to that version.

[What "production-ready" means](#what-production-ready-means-here) · [Decisions](#decisions-already-made) · [3D design](#the-3d-design) · [Steps](#delivery-plan) · [Features](#feature-checklist) · [Costs](#before-using-any-external-service) · [Interview kit](#what-to-say-in-interviews)

## What "production-ready" means here

The project can claim it when all of these are true:

- [ ] Every feature a visitor can reach works, or is clearly labelled as a demo.
- [ ] Accounts, private data and payments are protected, with tests that prove it.
- [ ] A refresh, double click, slow network or failed AI call never loses work.
- [ ] Failing tests block a release.
- [ ] It is fast and usable on a mid-range phone, by keyboard, and with 3D turned off.
- [ ] Errors are recorded somewhere you will see them, and you have practised rolling back.

It does not mean having real customers or real payments. Say that openly in an interview.

## Decisions already made

These are sensible defaults, so work can start. Change any of them before the step that uses it.

| Question | Default | Why |
| --- | --- | --- |
| Budget | ₹0. Free tiers with hard limits, no card-backed trials | Keeps the earlier rule |
| Payments | Razorpay **test mode** only | Shows a real payment flow with no real money |
| 3D artwork | Built in code from simple shapes | No artist needed, small downloads, and no doubt about who owns it |
| 3D character | Optional, after Step 9 | A good character needs modelling and animation. A weak one looks worse than none |
| Visual style | Keep the cream, violet, yellow and mint palette with thick ink outlines | It is already distinctive. Glass and purple-gradient 3D looks like a template |
| Main story | Student practice | Four equal workspaces are too much for a five-minute demo |
| Companies, interviewers and admin | Working and consistent, with little 3D | They show role-based design without taking over |

## The 3D design

**Changed on 22 December 2026.** The first toon-style desk did not look 3D, so the homepage now uses one realistic blue interview room. Blue is always the room and yellow is always the candidate's voice. The views are still pictures rendered in advance from [room.py](../scratch/interview-room/README.md), so visitors download no 3D code. The notes below about cream, violet, toon materials and live scenes describe the earlier idea. The colours and type live in [design.css](../app/design.css), so the whole app shares them. The student sidebar, Overview, Resume, AI Coach, Study Plan, Analytics, History, Book Session, My Bookings, Job Board, Resources, Community, Profile, Billing and Notifications are redesigned. The expert, company and admin workspaces and the emails are redesigned too.

### Where 3D appears

| Place | What the visitor sees | What it communicates |
| --- | --- | --- |
| Homepage hero | A desk with a laptop, boom microphone, speech bubble, mug and star. It turns gently with the pointer | "This is interview practice" |
| Homepage scroll | The camera moves through four beats: question, answer, feedback, better answer | How the product works |
| Interview setup | The desk changes slightly with the chosen role and difficulty | The choices matter |
| Recording an answer | Rings around the microphone move with the real voice level | "I can hear you" |
| Results | Four ink-outlined columns, one per skill. After a retry, the first attempt stays as a faint outline behind the new one | What improved, and by how much |
| Login, empty states, 404 | Still images rendered from the same desk | One consistent world |

Forms, tables, billing, admin and the writing area stay 2D. They keep the existing hard shadows and small press effects, because motion there gets in the way.

### How it is built

| Part | Choice | Notes |
| --- | --- | --- |
| Library | `three`, `@react-three/fiber` v9 and only the needed parts of `@react-three/drei` | On 22 December 2026, fiber 9.8.2 accepted React 19.0–19.3. The project uses 19.2.4. Check again at install |
| Look | Toon materials plus a dark outline around each shape | Matches the current ink drawing |
| Loading | HTML text and a still image first. Load 3D afterwards with `next/dynamic` and `ssr: false` inside a client component | The page is useful before 3D arrives |
| Drawing | Only redraw when something changes. Stop when off screen. Limit pixel density | Saves battery |
| Structure | One `components/studio/` folder: `StudioCanvas`, the props, and one small scene per page | One place to fix performance and fallbacks |
| Voice | Read the volume from the microphone stream the recorder already opens | No extra permission, and nothing extra is stored |

### Rules every scene must pass

- The heading, buttons, question and scores are real HTML. Nothing important exists only in 3D.
- Every scene has a still image for reduced motion, missing WebGL, a load error or a lost graphics context.
- There is a visible way to turn motion off, and the choice is remembered.
- Never more than one live scene on a page.
- Both light and dark themes look intentional.

**Starting budgets, to be measured and adjusted in Step 3:** at most 250 KB of compressed 3D code, 100 KB for the still image, and a steady 50 or more frames per second on a mid-range phone. If a scene misses its budget, simplify the scene.

## Delivery plan

Work from top to bottom. Each step ends with a check, and the next step starts only when it passes. Sizes compare steps with each other: S, M and L.

| Step | Result | Size |
| --- | --- | :---: |
| [1. Make it safe](#step-1--make-it-safe) | Accounts, payments and releases can be trusted | M |
| [2. Perfect the interview](#step-2--perfect-the-interview) | Practise → feedback → retry → compare, with no lost work | L |
| [3. Build the 3D homepage](#step-3--build-the-3d-homepage) | The five-second "wow" | L |
| [4. Bring 3D into practice](#step-4--bring-3d-into-practice) | Voice-reactive microphone and skill sculpture | M |
| [5. Add an instant demo](#step-5--add-an-instant-demo) | Anyone can try every role without signing up | M |
| [6. Finish the other features](#step-6--finish-the-other-features) | No dead ends in any workspace | L |
| [7. Unify the design](#step-7--unify-the-design) | All 36 pages feel like one product | M |
| [8. Prove the quality](#step-8--prove-the-quality) | Tests, speed and accessibility with evidence | M |
| [9. Release and prepare](#step-9--release-and-prepare-the-interview-kit) | Live site, README, video and practised answers | S |

**Interview coming soon?** Do Steps 1, 2, 3 and 5, then the README and video from Step 9. Hide any unfinished feature from the demo. A small product that works beats a large one with broken corners.

### Step 1 · Make it safe

The site is live and the repository is public, so this comes before any visual work. Keep the details of security problems in private notes until the fixes are released.

1. Change the database password and any key that has ever been shared or committed. Keep new values in Vercel and `.env.local` only.
2. Strengthen how Google and GitHub accounts are created, linked and signed out. Include accounts that already exist.
3. Rebuild the booking payment flow:
   - Save a pending booking and hold the slot **before** opening checkout.
   - Tie each payment to one student, service, slot, amount and currency, and enforce it with a unique database index.
   - Let the browser callback and the [webhook](../app/api/razorpay/webhook/route.js) both finish the same booking safely, in any order.
   - Return an error when saving fails, so Razorpay tries again.
4. Use one shared function to activate subscriptions. The [verify route](../app/api/subscriptions/verify/route.js) and webhook currently have separate copies.
5. Make [usage limits](../lib/usage.js) check and count in one database operation, so parallel requests cannot exceed them.
6. Count request limits per account after sign-in, with a looser limit per network. Today a whole college shares one [limit](../lib/api.js).
7. Protect `main` on GitHub so that only pull requests with passing checks can be merged. Update the test packages that currently fail the audit.

**Done when**

- [x] Every rule has a test, run against a temporary MongoDB. Key rules were broken on purpose to confirm that the tests fail.
- [x] In those tests: closing the browser after paying, two buyers choosing one slot, and repeated webhooks each end in one correct result.
- [ ] The same three cases pass with Razorpay's own test checkout on a preview deployment.
- [ ] A pull request with a failing test cannot be merged.

**Only the owner can do these**

- [ ] Change the database password and any key that was ever shared (item 1).
- [ ] Turn on branch protection for `main` and require the test and security checks (item 7).
- [ ] After release, check the logs for `booking.index_failed`. It means that old bookings contain duplicate payment references, which must be cleaned up first.

**Left for Step 6:** an admin screen for bookings marked `refund_due`. Until then they appear in the logs and to the student, and refunds are made in the Razorpay dashboard.

**You will learn:** idempotency (doing the same thing twice has the same effect as once), database indexes and webhooks.

### Step 2 · Perfect the interview

**Started on 22 December 2026.** The page is split into small files with one state machine (item 1). Estimates are labelled in the round and its results (part of item 4), drafts and resuming are dependable (item 5), and recording handles Safari, a blocked microphone, failed transcripts and leaving early (item 6). The rest waits until the dashboards are redesigned.

**Build after the redesign, in this order**

1. **Keep the last answer after a refresh.** Built in the new practice page: the text is saved in the browser and comes back with **Resume interview**. Confirm it on the live site after release. It does not follow the student to another device.
2. **Show words live while speaking.** Built with Deepgram, because browsers' own speech services proved unreliable: Edge offers one that often returns nothing. The recorder's own pieces of sound are streamed, so the microphone opens once. The browser's service is the backup, and the page says when neither works. Groq still writes the final answer.
3. **Try a question again and compare both answers** (items 2 and 3 below), with the 3D score blocks. Built: the first answer never changes and still decides the round's score, and only the latest extra try is kept beside it. Highlighting the improved phrase is not built; the page lists the newly covered points instead.

This is the heart of the product and of your demo.

1. Split the 1,398-line [interview page](../app/dashboard/interview/page.js) into setup, question, answer box, recorder, feedback and results. Move the flow into one state machine, so impossible combinations such as "recording while submitting" cannot happen.
2. Add **Try this question again**. Save the rewrite as a new attempt and never overwrite the first answer.
3. Show the two attempts side by side against the same criteria, with the improved phrase highlighted.
4. Label where each score came from: **AI feedback** or **Basic estimate** when the AI is unavailable. Keep estimates out of averages and shared scores.
5. Recover from trouble: keep the draft after a refresh, resume at the right question, and ignore double submits.
6. Make voice dependable: record → transcribe → edit → submit. Handle a denied microphone, silence, late transcripts and long recordings. Check the hosting upload limit against the 25 MB the [route](../app/api/interviews/transcribe/route.js) accepts.
7. Send the chosen focus skill to question selection and feedback. The [start route](../app/api/interviews/start/route.js) does not receive one today. Pick stored questions at random instead of from the first few.
8. Validate the shape of AI responses, set timeouts, and limit input length.

**Done when**

- [ ] A three-question round survives a refresh at every stage, and both attempts are still there.
- [ ] With the AI switched off, the round still finishes and every score is labelled as an estimate.
- [ ] One round uses exactly one credit, even after double clicks and retries.

**You will learn:** state machines, designing for failure, and testing code that depends on AI.

### Step 3 · Build the 3D homepage

1. Read the lazy-loading guide in `node_modules/next/dist/docs/`, then build a small trial: one outlined microphone on a test page. Measure download size and phone performance **before** building the full scene.
2. Build the desk from simple shapes in `components/studio/`. Do not reuse the glass shape in `scratch/`. It says nothing about interviews.
3. Render the still image from the finished scene and use it as the first thing visitors see.
4. Rebuild the [hero](../components/landing/InterviewRoom.jsx) around the desk. Keep the headline and both buttons as HTML, above the scene on phones.
5. Connect the four scroll beats to the existing [sample questions](../components/landing/sampleRounds.js). Picking the stronger answer visibly changes the scene.
6. Replace the placeholder testimonials with something true, such as a sample comparison or a short "how it was built" section.
7. Let public pages be pre-built by removing the site-wide `force-dynamic` setting from the [root layout](../app/layout.js). Pages such as signup that read the address bar will need a `Suspense` wrapper. Delete the unused 2.9 MB `hero-interview.png`.

**Done when**

- [ ] The scene works on a phone and a laptop in both themes, and stops drawing when scrolled away.
- [ ] The page still looks finished with WebGL blocked, reduced motion on, or the 3D download failing.
- [ ] The heading and buttons work before the 3D loads.

**You will learn:** scenes, cameras and lights, plus how to add heavy features without slowing a page.

### Step 4 · Bring 3D into practice

1. Show the desk on the setup screen, then shrink it to the microphone when practice begins.
2. Drive the microphone rings from the real voice level. Show **Recording** in text as well.
3. Build the skill sculpture for results and retry comparisons, using the same numbers as the 2D breakdown.
4. Place a readable table beside it with every score. Offer **Download as image** for sharing.
5. Remove the scene completely while the student is typing.

**Done when**

- [ ] The sculpture, table and downloaded report show the same numbers.
- [ ] Leaving or cancelling releases the microphone and the graphics memory. Ten rounds in a row do not slow the page down.
- [ ] A keyboard or screen-reader user gets the same information.

### Step 5 · Add an instant demo

Most reviewers will not create an account. Give them two ways in.

1. **Guest round.** A **Try it now** button opens a real three-question practice round without sign-up. It uses example feedback or labelled estimates, stays in the browser, and never calls a paid service.
2. **Role tour.** Buttons for Student, Interviewer, Company and Admin open a workspace filled with fictional data.
   - Create demo sessions on the server and block their changes there. Hiding buttons is not enough.
   - Never publish a shared password.
   - Keep demo data away from real users, emails, payments and AI calls.
3. Write the missing `lib/seed.js` and `lib/seed-demo.js` scripts. They must refuse to run against the production database and be safe to run twice.

**Done when**

- [ ] A new visitor reaches a before-and-after comparison within 60 seconds.
- [ ] Automated tests show that a demo user cannot change data or see a real person's data.
- [ ] A fresh copy of the project can be filled with demo data by one command.

### Step 6 · Finish the other features

Work through the [feature checklist](#feature-checklist). For each row, fix the gap, handle loading, empty and error states, and add a test for its most important rule. Finish the student rows first, then bookings, jobs and admin.

**Done when**

- [ ] Every row is finished, or its entry point is hidden.
- [ ] You have walked through each role on a phone and found no dead ends.

### Step 7 · Unify the design

1. Turn repeated colours, spacing and shadows into shared values in [design.css](../app/design.css).
2. Keep one version each of the button, card, badge, select and theme toggle. About 23 interface files appear unused. Confirm that, then remove them.
3. Lead each page with one clear action. The student overview should start with "resume" or "practise your weakest skill".
4. Give sign-in, empty states, loading and 404 pages still images from the 3D desk.
5. Remove any number that is not real.
6. Check each page at 375 px and desktop width, in both themes.

**Done when** screenshots of all four workspaces, placed side by side, clearly belong to one product.

### Step 8 · Prove the quality

| Area | What to add | Target |
| --- | --- | --- |
| Rules | Jest tests for login, password reset, interviews, payments and permissions | Every route that changes data has a success, refused and invalid-input test |
| Database | Tests against a temporary MongoDB, because mocks cannot prove unique indexes or races | Payments, credits and bookings covered |
| Browser | Playwright tests for sign-in, a full interview with retry, a test booking, and each role tour | Run on every pull request |
| Accessibility | axe checks, plus a manual keyboard and screen-reader pass | No serious issues, aiming for WCAG 2.2 AA |
| Speed | Lighthouse and a real phone. Add database indexes, and stop [analytics](../app/api/analytics/overview/route.js) loading every full answer | LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 |
| Security | Content Security Policy that still allows Razorpay and 3D, safe search input, no personal data in logs | Checked in the browser console |
| Monitoring | An error tracker or log alerts, and an uptime check on `/api/health` | A deliberate test error reaches you |

At the last count, tests covered 33% of lines, and 39 of 55 API files had no coverage. Aim to cover the risky paths. A high percentage on its own proves little.

**Done when** the whole set passes on a pull request, and you have saved the before-and-after speed results.

### Step 9 · Release and prepare the interview kit

1. Test the release on a Vercel preview with a separate database and test keys.
2. Practise a rollback and a database restore using fictional data.
3. Release through a pull request. Check every demo path on the live site from a phone that is not signed in.
4. Rewrite the README opening: one line on what it is, a short clip of the 3D studio, the live link, **Try it now**, an architecture diagram, and three hard problems you solved.
5. Record a 60-second video as a backup for poor Wi-Fi.
6. Move `scratch/` out of the repository and correct the outdated pages in `docs/`.
7. Ask two people to try it without help. Fix whatever confuses both of them.

**Done when** someone new can open the link, understand the product and finish the demo without a question.

## Feature checklist

"Gap" comes from reading the code. Reproduce each one before fixing it.

| Feature | Gap today | Finished when |
| --- | --- | --- |
| Sign-up, email, reset | No browser test. After a password reset, another device can stay signed in for up to 12 hours, but cannot renew | Each email link works once, and a reset signs out other devices |
| Google and GitHub sign-in | Sign-out does not fully end the session | Signing out on a shared computer is final |
| Mock interview | See Step 2 | See Step 2 |
| History and analytics | Loads all sessions with full answers | Pages load a limited list, and charts match reports |
| Résumé analysis | Past analyses now have a screen. If the AI fails, it still uses a credit | History is visible, and failures cost nothing |
| AI coach | "Persistent" memory is erased at sign-out. Code in older messages can break its summary | Memory lasts for Pro users until they clear it |
| Study plan | Skills are not carried into practice | Each task opens a matching practice round |
| Expert booking | See Step 1. Ratings now come only from real reviews. Payment results stay on screen instead of in a pop-up | Payment, confirmation and rating work end to end, and new experts show "New" |
| Plans | The Elite discount and booking access are advertised but not applied | Prices and access match the pricing page, or the claim is removed |
| Jobs and applications | Score sharing can include AI-failure estimates | Only real scores are shared, and only with consent |
| Company hiring | The applicant list has no page limit | Paged list, and candidates are told about changes |
| Community | Admins can remove posts and replies. Members can’t delete their own or report others | Delete your own, and report |
| Profile photo | Uploads need Cloudinary on Vercel. Without it, students see a clear message | Set the Cloudinary keys |
| Company profile | Students see only the company name on a job | Show the description, website and logo on job listings |
| Elite plan | The student's discount is applied and saved on the booking. Who pays for it is undecided | Decide what experts are paid for discounted sessions |

## Before using any external service

Free plans change. Before Step 5 and again before Step 9, check the official page for each service and write down the date, limits and what happens when they run out.

| Service | Used for | Keep it free and safe by |
| --- | --- | --- |
| [Vercel](https://vercel.com/docs/plans/hobby) | Hosting | Confirming the plan allows this use. Razorpay stays in test mode |
| [MongoDB Atlas](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) | Database | Separate databases for live, preview and development |
| [Groq](https://console.groq.com/docs/rate-limits) | AI and speech-to-text | A daily limit in the app, then labelled estimates |
| Razorpay | Test payments | Test keys only, with a visible "Test mode" label |
| Resend or Gmail | Account emails | Low limits, and no emails from demo sessions |
| Cloudinary | Profile photos | Optional. Fall back to initials |

If a service would need a card or could bill you automatically, leave it out.

## What to say in interviews

**The 60-second demo.** Open the homepage and move the 3D desk → **Try it now** → give a weak answer → read the feedback → try again → show the skill columns grow → open the code for one hard problem.

Prepare a two-minute story for each of these, in the order problem, options, choice and result:

1. **Payments.** What happens if the browser closes just after payment?
2. **3D and speed.** How does the page stay fast with a 3D scene on it?
3. **AI reliability.** What does the student see when the AI is slow, wrong or offline?
4. **Security.** How do you know a company cannot read another company's applicants?
5. **Trade-offs.** Why one Next.js app instead of microservices? What would change at 100 times the traffic?

Keep it honest. Say that payments are in test mode and demo data is fictional. Only quote numbers you measured, and be ready to explain any code that AI tools helped you write.

## Working routine

For every step: create a branch → read the existing code → make one small change → test it → review the difference → open a pull request → write two sentences on what you learned. Those notes become your interview answers.

**Ideas for later:** an animated 3D interviewer, spoken conversation with the AI, team accounts, a mobile app, and other languages.
