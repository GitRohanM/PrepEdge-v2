# PrepEdge — System Architecture Document

## 1. High-Level Architecture

PrepEdge follows a **monolithic Next.js architecture** with clear separation of concerns between the presentation layer, API layer, service layer, and data layer.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          PRESENTATION LAYER                              │
│                                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌───────────┐  │
│  │   Student    │  │  Interviewer │  │   Company    │  │   Admin   │  │
│  │  Dashboard   │  │   Portal     │  │   Portal     │  │   Panel   │  │
│  │  (13 pages)  │  │  (4 pages)   │  │  (3 pages)   │  │  (5 tabs) │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  └───────────┘  │
│                                                                         │
│  React 18 │ Next.js App Router │ Tailwind CSS │ Radix UI │ Recharts    │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│                            API LAYER (20+ route groups)                  │
│                                                                         │
│  /api/auth/*          Authentication (login, register, OAuth, verify)   │
│  /api/interviews/*    Mock interview lifecycle                           │
│  /api/resume/*        Resume upload and AI analysis                      │
│  /api/coach/*         AI coaching conversations                          │
│  /api/bookings/*      Interviewer booking workflow                       │
│  /api/jobs/*          Job listings and applications                      │
│  /api/company/*       Company job CRUD and applicant management          │
│  /api/community/*     Forum posts and replies                            │
│  /api/notifications/* Notification CRUD                                  │
│  /api/admin/*         Admin operations                                   │
│  /api/analytics/*     User performance analytics                         │
│  /api/razorpay/*      Payment webhook handling                           │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
┌────────────────────────────────────▼────────────────────────────────────┐
│                          MIDDLEWARE LAYER                                │
│                                                                         │
│  ┌────────────────┐  ┌──────────────┐  ┌────────────┐  ┌───────────┐  │
│  │ Authentication │  │ Rate Limiting│  │ Validation │  │Plan/Usage │  │
│  │ (JWT verify,   │  │ (MongoDB     │  │ (Zod       │  │Enforcement│  │
│  │  role check)   │  │  counters)   │  │  schemas)  │  │           │  │
│  └────────────────┘  └──────────────┘  └────────────┘  └───────────┘  │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
          ┌──────────────────────────┼──────────────────────────┐
          │                          │                          │
┌─────────▼─────────┐  ┌────────────▼────────────┐  ┌─────────▼─────────┐
│   DATA LAYER      │  │    AI SERVICE LAYER     │  │  EXTERNAL APIs    │
│                   │  │                          │  │                   │
│  MongoDB Atlas    │  │  LangChain + Groq       │  │  Razorpay         │
│  (Mongoose ODM)   │  │                          │  │  Cloudinary       │
│                   │  │  • evaluateAnswer()     │  │  Google OAuth     │
│  12 Collections:  │  │  • analyzeResume()      │  │  GitHub OAuth     │
│  • users          │  │  • generateQuestions()  │  │  Resend           │
│  • sessions       │  │  • coachResponse()     │  │  Nodemailer       │
│  • questions      │  │  • generateStudyPlan() │  │                   │
│  • resumes        │  │                          │  │                   │
│  • bookings       │  │  Uses:                   │  │                   │
│  • interviewerSvcs│  │  • ChatGroq             │  │                   │
│  • timeSlots      │  │  • RunnableSequence     │  │                   │
│  • jobListings    │  │  • StructuredOutput     │  │                   │
│  • jobApplications│  │  • ConversationMemory   │  │                   │
│  • communityPosts │  │  • Zod Schemas          │  │                   │
│  • notifications  │  │                          │  │                   │
│  • coachMemories  │  │  Fallback: Rule-based   │  │                   │
│  • subscriptions  │  │  engine when LLM fails  │  │                   │
│  • rateLimitCtrs  │  │                          │  │                   │
└───────────────────┘  └──────────────────────────┘  └───────────────────┘
```

---

## 2. Entity-Relationship Diagram

```
┌─────────────────────┐          ┌─────────────────────┐
│        USER         │          │      SESSION         │
├─────────────────────┤          ├─────────────────────┤
│ _id (ObjectId)      │──┐       │ _id (ObjectId)      │
│ name                │  │       │ user (FK → User)    │◄── belongs to
│ email (unique)      │  │       │ role                │
│ password (hashed)   │  │       │ difficulty          │
│ accountType         │  │       │ mode                │
│ plan (free/pro/elite)│ │       │ status              │
│ usage {}            │  │       │ answers [] (embed)  │
│ stats {}            │  │       │ summary {}          │
│ isAdmin             │  │       │ completedAt         │
│ provider            │  │       └─────────────────────┘
│ isVerified          │  │
└─────────────────────┘  │       ┌─────────────────────┐
         │               │       │      RESUME         │
         │               │       ├─────────────────────┤
         │               ├──────►│ user (FK → User)    │
         │               │       │ originalFilename    │
         │               │       │ targetRole          │
         │               │       │ rawText             │
         │               │       │ extracted {}        │
         │               │       │ scores {}           │
         │               │       │ recommendations []  │
         │               │       └─────────────────────┘
         │               │
         │               │       ┌─────────────────────┐
         │               │       │    COACH MEMORY     │
         │               │       ├─────────────────────┤
         │               ├──────►│ user (FK, unique)   │
         │               │       │ summary             │
         │               │       │ messages []         │
         │               │       │ lastUsedAt          │
         │               │       └─────────────────────┘
         │               │
         │               │       ┌─────────────────────┐
         │               │       │   NOTIFICATION      │
         │               │       ├─────────────────────┤
         │               └──────►│ user (FK → User)    │
         │                       │ type                │
         │                       │ title               │
         │                       │ message             │
         │                       │ isRead              │
         │                       │ actionUrl           │
         │                       └─────────────────────┘
         │
         │  ┌─────────────────────────────────────────────────────┐
         │  │              BOOKING SYSTEM                          │
         │  │                                                     │
         │  │  ┌──────────────────┐     ┌──────────────────┐     │
         │  │  │INTERVIEWER_SERVICE│     │    TIME_SLOT     │     │
         ├──┤  ├──────────────────┤     ├──────────────────┤     │
         │  │  │ interviewer (FK) │     │ interviewer (FK) │     │
         │  │  │ type             │     │ date             │     │
         │  │  │ duration         │     │ startTime        │     │
         │  │  │ price (INR)      │     │ endTime          │     │
         │  │  │ isActive         │     │ isBooked         │     │
         │  │  └────────┬─────────┘     └────────┬─────────┘     │
         │  │           │                        │               │
         │  │           ▼                        ▼               │
         │  │  ┌─────────────────────────────────────────┐       │
         │  │  │              BOOKING                     │       │
         │  │  ├─────────────────────────────────────────┤       │
         │  │  │ student (FK → User)                     │       │
         │  │  │ interviewer (FK → User)                 │       │
         │  │  │ service (FK → InterviewerService)       │       │
         │  │  │ slot (FK → TimeSlot)                    │       │
         │  │  │ amount, status, razorpayOrderId         │       │
         │  │  └─────────────────────────────────────────┘       │
         │  └─────────────────────────────────────────────────────┘
         │
         │  ┌─────────────────────────────────────────────────────┐
         │  │              JOB SYSTEM                              │
         │  │                                                     │
         │  │  ┌──────────────────┐     ┌──────────────────┐     │
         │  │  │   JOB_LISTING    │     │ JOB_APPLICATION  │     │
         ├──┤  ├──────────────────┤     ├──────────────────┤     │
         │  │  │ company (FK)     │◄────│ job (FK)         │     │
         │  │  │ title            │     │ student (FK)     │     │
         │  │  │ location, type   │     │ status           │     │
         │  │  │ skills, salary   │     │ resumeUrl        │     │
         │  │  │ applicants count │     │ (unique: job+    │     │
         │  │  └──────────────────┘     │  student)        │     │
         │  │                           └──────────────────┘     │
         │  └─────────────────────────────────────────────────────┘
         │
         │  ┌──────────────────┐     ┌──────────────────────┐
         │  │  COMMUNITY_POST  │     │    SUBSCRIPTION      │
         ├──┤  ├──────────────────┤     ├──────────────────────┤
         │  │ author (FK)     │     │ user (FK → User)      │
         │  │ title, body     │     │ plan (pro/elite)      │
         │  │ upvotes         │     │ billingCycle          │
         │  │ replies [] embed│     │ amount (INR)          │
            └──────────────────┘     │ razorpayOrderId       │
                                     │ status                │
         ┌──────────────────┐        └──────────────────────┘
         │    QUESTION      │
         ├──────────────────┤        ┌──────────────────────┐
         │ text             │        │  RATE_LIMIT_COUNTER  │
         │ role             │        ├──────────────────────┤
         │ category         │        │ key                  │
         │ difficulty       │        │ bucket               │
         │ keyConcepts []   │        │ count                │
         │ timesAsked       │        │ resetAt (TTL index)  │
         └──────────────────┘        └──────────────────────┘
```

---

## 3. Authentication Flow

```
┌──────────┐                    ┌──────────────┐                  ┌─────────────┐
│  Client  │                    │  API Route   │                  │  MongoDB    │
└────┬─────┘                    └──────┬───────┘                  └──────┬──────┘
     │                                 │                                 │
     │  POST /api/auth/register        │                                 │
     │────────────────────────────────►│                                 │
     │  {name, email, password,        │  Validate with Zod              │
     │   accountType}                  │  Hash password (bcrypt 12)      │
     │                                 │  Generate verification token    │
     │                                 │─────────────────────────────────►
     │                                 │  Insert user                    │
     │                                 │◄─────────────────────────────────
     │                                 │  Send verification email        │
     │◄────────────────────────────────│  (Resend/Nodemailer)            │
     │  {success, message}             │                                 │
     │                                 │                                 │
     │  POST /api/auth/login           │                                 │
     │────────────────────────────────►│                                 │
     │  {email, password}              │─────────────────────────────────►
     │                                 │  Find user, verify password     │
     │                                 │◄─────────────────────────────────
     │                                 │  Sign JWT access token (7d)     │
     │                                 │  Sign JWT refresh token (30d)   │
     │◄────────────────────────────────│  Set httpOnly cookies           │
     │  Set-Cookie: accessToken        │                                 │
     │  Set-Cookie: refreshToken       │                                 │
     │                                 │                                 │
     │  GET /api/auth/me               │                                 │
     │  Cookie: accessToken=...        │                                 │
     │────────────────────────────────►│                                 │
     │                                 │  Verify JWT                     │
     │                                 │  Check user exists & active     │
     │◄────────────────────────────────│                                 │
     │  {user profile}                 │                                 │
     │                                 │                                 │
     ▼                                 ▼                                 ▼
```

### OAuth Flow (Google/GitHub)
```
Client → NextAuth → Google/GitHub → Callback → Find/Create User → Set JWT Cookies → Redirect
```

---

## 4. AI Interview Evaluation Pipeline

```
┌──────────┐         ┌───────────────┐         ┌─────────────────────────┐
│  Student │         │ /api/interviews│         │   LangChain Service     │
│  Client  │         │   /answer      │         │   (services/langchain)  │
└────┬─────┘         └───────┬───────┘         └───────────┬─────────────┘
     │                       │                             │
     │  POST {answer,        │                             │
     │   questionId,         │                             │
     │   sessionId}          │                             │
     │──────────────────────►│                             │
     │                       │  Validate input             │
     │                       │  Check plan usage quota     │
     │                       │                             │
     │                       │  evaluateAnswer(question,   │
     │                       │    answer, role, concepts)  │
     │                       │────────────────────────────►│
     │                       │                             │
     │                       │         ┌───────────────────┤
     │                       │         │ Build LCEL Chain: │
     │                       │         │                   │
     │                       │         │ ChatPromptTemplate│
     │                       │         │       │           │
     │                       │         │       ▼           │
     │                       │         │   ChatGroq        │
     │                       │         │  (llama-3.3-70b)  │
     │                       │         │       │           │
     │                       │         │       ▼           │
     │                       │         │ StructuredOutput  │
     │                       │         │ Parser (Zod)      │
     │                       │         └───────────────────┤
     │                       │                             │
     │                       │◄────────────────────────────│
     │                       │  {score, clarity, depth,    │
     │                       │   relevance, feedback,      │
     │                       │   strengths, improvements,  │
     │                       │   followUpQuestion, ...}    │
     │                       │                             │
     │                       │  Store in session.answers[] │
     │                       │  Update question.timesAsked │
     │◄──────────────────────│                             │
     │  {evaluation object}  │                             │
     │                       │                             │
     │  ─── ON FAILURE ───   │                             │
     │                       │  Fallback to rule-based     │
     │                       │  evaluation (keyword match, │
     │                       │  structure analysis, length)│
     │◄──────────────────────│                             │
     │  {evaluation, _fallback: true}                      │
     ▼                       ▼                             ▼
```

### Evaluation Dimensions (8-point scoring)
1. **Overall Score** (0-100)
2. **Clarity** — How clear and well-structured the answer is
3. **Depth** — Technical depth and completeness
4. **Relevance** — How well it addresses the question
5. **Concept Understanding** — Grasp of underlying concepts
6. **Communication Clarity** — Articulation quality
7. **Real-World Application** — Practical examples cited
8. **Problem-Solving Approach** — Methodology and reasoning

---

## 5. Subscription & Payment Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│                    SUBSCRIPTION TIERS                                │
├──────────────┬──────────────────┬──────────────────────────────────┤
│     FREE     │       PRO        │           ELITE                  │
├──────────────┼──────────────────┼──────────────────────────────────┤
│ 3 interviews │ 50 interviews    │ Unlimited interviews             │
│ 1 resume     │ 20 resumes       │ Unlimited resumes                │
│ 5 coach msgs │ 50 coach msgs    │ Unlimited coach                  │
│ Basic eval   │ Advanced eval    │ Priority AI + Study Plans        │
│ Community    │ + Booking access  │ + Priority support               │
│ Free         │ ₹499/mo ₹4999/yr │ ₹999/mo ₹9999/yr               │
└──────────────┴──────────────────┴──────────────────────────────────┘

Payment Flow:
┌────────┐      ┌──────────┐      ┌──────────┐      ┌──────────────┐
│ Client │─────►│ Create   │─────►│ Razorpay │─────►│ Verify &     │
│ clicks │      │ Order    │      │ Checkout │      │ Activate     │
│ upgrade│      │ (server) │      │ (client) │      │ (webhook)    │
└────────┘      └──────────┘      └──────────┘      └──────────────┘
                     │                                      │
                     ▼                                      ▼
              Subscription doc                    Update user.plan
              status: 'pending'                   status: 'active'
                                                  planExpiresAt: +30d
```

### Usage Quota Enforcement
```javascript
// On every AI API call:
1. getEffectivePlan(user)          // Check if plan is still active
2. checkMonthlyUsage(user, type)   // Compare usage vs plan limits
3. If exceeded → 402 "Upgrade Required"
4. If allowed  → Proceed + increment usage counter
```

---

## 6. Rate Limiting Architecture

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────────┐
│  Request    │────►│  Rate Limiter    │────►│  MongoDB Counter    │
│  Arrives    │     │  Middleware       │     │  Collection         │
└─────────────┘     └──────────────────┘     └─────────────────────┘
                           │                         │
                           │  Key = userId/IP        │
                           │  Bucket = time window   │
                           │                         │
                           │  findOneAndUpdate       │
                           │  { $inc: {count: 1} }   │
                           │                         │
                    ┌──────▼──────┐                  │
                    │ count > max? │                  │
                    └──────┬──────┘                  │
                     No    │    Yes                   │
                     │     │     │                    │
                     ▼     │     ▼                    │
                  Allow    │  429 Too Many            │
                  Request  │  Requests               │
                           │                         │
                           │  TTL Index on resetAt   │
                           │  (auto-cleanup)         │
                           ▼                         ▼
```

---

## 7. Component Architecture (Frontend)

```
app/layout.js (Root)
├── providers.js (Auth context, Theme, Toast)
│
├── app/dashboard/layout.js (Student Shell)
│   ├── Sidebar navigation
│   ├── Top bar with NotificationBell
│   └── Content area
│       ├── /dashboard (Home — stats cards, recent sessions)
│       ├── /dashboard/interview (AI Mock Interview)
│       ├── /dashboard/coach (AI Coach Chat)
│       ├── /dashboard/resume (Resume Analyzer)
│       ├── /dashboard/study-plan (Study Plan Generator)
│       ├── /dashboard/history (Session History)
│       ├── /dashboard/analytics (Performance Charts)
│       ├── /dashboard/book (Browse Interviewers)
│       ├── /dashboard/bookings (My Bookings)
│       ├── /dashboard/jobs (Job Board)
│       ├── /dashboard/community (Forum)
│       ├── /dashboard/resources (Learning Resources)
│       ├── /dashboard/billing (Subscription Plans)
│       └── /dashboard/profile (Edit Profile)
│
├── app/interviewer/layout.js (Interviewer Shell)
│   └── /interviewer (Dashboard)
│       ├── /interviewer/services
│       ├── /interviewer/slots
│       ├── /interviewer/bookings
│       └── /interviewer/profile
│
├── app/company/layout.js (Company Shell)
│   └── /company (Dashboard)
│       ├── /company/jobs
│       ├── /company/candidates
│       └── /company/profile
│
└── app/admin/layout.js (Admin Shell)
    └── /admin?tab=overview|users|questions|jobs|settings
```

---

## 8. Security Measures

| Layer | Mechanism | Implementation |
|-------|-----------|----------------|
| **Authentication** | JWT with httpOnly cookies | `lib/auth.js` — access (7d) + refresh (30d) tokens |
| **Password** | bcrypt with 12 salt rounds | `lib/models.js` — pre-save hook |
| **OAuth** | NextAuth.js with PKCE | `lib/auth-options.js` |
| **Input Validation** | Zod schemas on all routes | `lib/validation.js` |
| **Rate Limiting** | MongoDB-backed sliding window | `lib/rate-limit.js` |
| **RBAC** | Middleware role checks | `lib/middleware.js` |
| **XSS Prevention** | httpOnly cookies, CSP headers | `vercel.json` headers |
| **Clickjacking** | X-Frame-Options: DENY | `vercel.json` headers |
| **Email Verification** | Crypto tokens with expiry | `lib/email.js` |
| **Plan Enforcement** | Server-side quota checks | `lib/usage.js` + `lib/plans.js` |

---

## 9. Deployment Architecture

```
┌─────────────────────────────────────────────────────┐
│                    VERCEL                             │
│  ┌─────────────────────────────────────────────┐    │
│  │          Edge Network (CDN)                  │    │
│  │  Static assets, ISR pages, image optimization│    │
│  └──────────────────────┬──────────────────────┘    │
│                         │                            │
│  ┌──────────────────────▼──────────────────────┐    │
│  │        Serverless Functions                  │    │
│  │  API routes (auto-scaled, 30s timeout)       │    │
│  └──────────────────────┬──────────────────────┘    │
└─────────────────────────┼───────────────────────────┘
                          │
        ┌─────────────────┼─────────────────┐
        │                 │                 │
┌───────▼──────┐  ┌──────▼───────┐  ┌──────▼──────┐
│ MongoDB Atlas│  │  Groq Cloud  │  │  Razorpay   │
│ (Database)   │  │  (LLM API)   │  │  (Payments) │
└──────────────┘  └──────────────┘  └─────────────┘
```

---

## 10. Data Flow — Complete Interview Session

```
1. Student clicks "Start Interview"
   → POST /api/interviews/start
   → Fetch/generate questions (DB + LangChain)
   → Create Session document (status: in_progress)
   → Return session ID + first question

2. Student answers each question
   → POST /api/interviews/answer
   → LangChain evaluateAnswer() → 8-dimension scoring
   → Push to session.answers[]
   → Return evaluation + next question

3. Student completes session
   → POST /api/interviews/complete
   → session.computeSummary() (average scores, grade)
   → user.updateStats() (lifetime averages)
   → Increment usage.interviews counter
   → Create notification
   → Return final scorecard

4. Student views analytics
   → GET /api/analytics/overview
   → Aggregate across all sessions
   → Return trends, dimension breakdowns
```

---

## 11. Technology Decisions & Trade-offs

| Decision | Rationale | Trade-off |
|----------|-----------|-----------|
| Next.js App Router | SSR + API in one codebase, simplified deployment | Larger bundle than SPA for some pages |
| MongoDB over PostgreSQL | Flexible schemas for varied user types, embedded documents for sessions | No JOIN support, eventual consistency |
| LangChain over direct API | Structured outputs, chain composition, provider abstraction | Additional dependency, version complexity |
| Groq over OpenAI | 10x faster inference, free tier, sufficient quality | Smaller model selection, newer provider |
| JWT over sessions | Stateless, no session store needed, works across services | Token revocation requires blocklist |
| MongoDB rate limiting over Redis | Single database dependency, simpler ops | Higher latency than Redis for high-traffic |
| Embedded answers in sessions | Single query for full session, atomic updates | Document size limit (16MB) for very long sessions |
| Rule-based fallbacks | Graceful degradation when LLM is unavailable | Lower quality evaluation in fallback mode |

---

*Last updated: 2025*
