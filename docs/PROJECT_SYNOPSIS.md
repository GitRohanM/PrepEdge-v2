# PROJECT SYNOPSIS
## PrepEdge: AI-Powered Interview Preparation and Booking Platform

**Project Type:** Full-Stack Web Application (AI/ML & E-Commerce Integration)  
**Academic Year:** 2026  
**Target Audience:** Job Seekers, Professional Interviewers, Hiring Companies, and Platform Administrators  

---

## 1. Abstract

In the modern competitive job market, candidates face significant barriers during technical and behavioral interview preparation. Traditional methods—such as reading static question banks or practicing in front of mirrors—lack personalized, objective, and qualitative evaluation. Additionally, professional resume screening processes increasingly rely on automated Applicant Tracking Systems (ATS), which screen out qualified candidates due to formatting errors or keyword mismatches. 

**PrepEdge** is an innovative, unified, multi-role interview preparation platform designed to address these gaps. Built on a monolithic Next.js architecture, PrepEdge serves four distinct user roles—**Students**, **Interviewers**, **Companies**, and **Admins**—each with dedicated, custom-tailored dashboards and distinct business workflows. 

The platform leverages **LangChain orchestrated with Groq's high-speed Llama-3.3-70B model** to deliver instant, 8-dimensional mock interview evaluations, resume scoring with ATS alignment, an AI-powered Coach with persistent database-backed conversational memory, and dynamic 7-day study plan generation. Furthermore, PrepEdge integrates the **Razorpay Payment Gateway** for booking 1:1 live mock interviews with human experts, presenting a seamless bridge between self-paced AI preparation and real-world mentorship.

---

## 2. Problem Statement

Fresh graduates and active job seekers encounter multiple friction points when preparing for tech and corporate interviews:
1. **Disconnected Preparation Ecosystem:** Candidates are forced to use fragmented tools—practicing coding on one platform, reviewing resumes on another, looking for jobs on a third, and booking mentors on external scheduling platforms.
2. **Lack of In-depth, Structured Feedback:** Existing mock interview tools either provide binary correct/incorrect responses or superficial feedback, failing to evaluate communication quality, concept depth, and problem-solving methodologies.
3. **The ATS Black Box:** Candidates struggle to understand why their resumes fail automated screenings, as most ATS checkers operate as closed systems without providing actionable, section-specific remediation.
4. **Inefficient Study Routing:** Job seekers rarely receive customized study pathways; instead, they review generic prep documents rather than focusing on their concrete, data-backed weaknesses.
5. **High Cost of Expert Mentorship:** Scheduling a mock interview with a senior industry engineer involves cumbersome email chains, manual scheduling, and untrusted payment methods.

---

## 3. Objectives of the Proposed System

The primary objectives of the **PrepEdge** platform are:
- **Build a Unified Preparation Ecosystem:** Create a single, secure, multi-tenant portal that handles role-based dashboards for students, interviewers, companies, and administrators.
- **Provide Multidimensional AI Evaluation:** Implement an automated interview agent evaluating answers across eight core performance criteria (Clarity, Depth, Relevance, Core Concept Understanding, Communication, Practical Examples, Reasoned Problem-Solving, and Overall Quality).
- **Deliver Actionable Resume Diagnostic Analysis:** Parse PDF resumes on the server, analyze contents against ATS scoring standards, identify critical skill gaps, and provide specific, line-by-line improvement recommendations.
- **Ensure Persistent Conversational Coaching:** Enable a responsive, always-available AI Career Coach that retains conversational context across long-term user log-ins by persisting memory states in a database.
- **Facilitate Verified 1:1 Booking & Transaction Handling:** Offer a marketplace where students can book live video interview slots with verified expert interviewers, secured via automated order creation and Razorpay payments.
- **Establish a Seamless Hiring Pipeline:** Enable companies to post vacancies, establish specific skill requirements, and manage applicant lists (shortlisting or rejecting candidates) with transparent status tracking.

---

## 4. Existing System vs. Proposed System

| Dimension | Existing Systems (Traditional Prep) | Proposed System (PrepEdge) |
|---|---|---|
| **Platform Scope** | Scattered (isolated resume checks, separate blogs, separate job boards). | **Unified:** Mock interviews, AI coaching, resume checks, jobs, and expert bookings in one app. |
| **Interview Practice** | Static text sheets, non-interactive video recording, or no feedback. | **Dynamic AI Agent:** Role-specific, real-time question generation and 8-dimension scoring. |
| **Coaching Interface** | No coaching or expensive, scheduled human career coaches. | **AI Coach:** Instant 24/7 guidance with persistent database-backed context memory. |
| **Resume Check** | Generic keyword matching or paid manual ATS reviews. | **Diagnostic Parsing:** Server-side PDF parsing and semantic analysis with skill gap detection. |
| **Mentorship Booking** | Manual schedules, social media outreach, insecure direct payments. | **Secure Marketplace:** Verified slots, calendar visibility, and Razorpay-secured payments. |
| **Hiring Pipeline** | Separate email applications, leading to unread resumes. | **Direct Pipeline:** Match ATS-parsed resumes to company job posts, complete with applicant status tracking. |

---

## 5. System Architecture

PrepEdge utilizes a state-of-the-art **monolithic Next.js 14 (App Router) architecture** combined with a robust middleware layer and external cloud microservices.

```
                    ┌────────────────────────────────────────────────────────┐
                    │                   PRESENTATION LAYER                   │
                    │   React 18  •  Tailwind CSS  •  Framer Motion  •  Recharts│
                    └───────────────────────────┬────────────────────────────┘
                                                │ HTTPS
                    ┌───────────────────────────▼────────────────────────────┐
                    │                 MIDDLEWARE & API GATEWAY               │
                    │   JWT Authentication  •  MongoDB Rate Limiter  •  Zod  │
                    └───────────────────────────┬────────────────────────────┘
                                                │
                          ┌─────────────────────┴─────────────────────┐
                          │                                           │
         ┌────────────────▼────────────────┐         ┌────────────────▼────────────────┐
         │          DATA LAYER             │         │         AI SERVICE LAYER        │
         │   MongoDB Atlas (Mongoose ODM)  │         │   LangChain Orchestration       │
         │                                 │         │   Groq Cloud (Llama-3.3-70B)    │
         │   • Users, Bookings, Sessions   │         │                                 │
         │   • Resumes, JobListings, Slots │         │   • evaluateAnswer()            │
         │   • RateLimitCtrs, CoachMemory  │         │   • analyzeResume()             │
         └────────────────┬────────────────┘         └─────────────────────────────────┘
                          │
         ┌────────────────▼────────────────┐
         │         EXTERNAL APIs           │
         │   • Razorpay SDK (Payments)     │
         │   • Cloudinary (Media Storage)  │
         │   • Resend / Nodemailer (Email) │
         └─────────────────────────────────┘
```

---

## 6. Core Modules

### 6.1. Student Module (13 Integrated Sub-modules)
1. **AI Mock Interviews:** Conducts interactive question-answer rounds. Provides scorecards across 8 cognitive categories.
2. **AI Coach:** A chatbot specializing in career guidance, using a summarized memory chain to optimize LLM context usage.
3. **Resume Analyzer:** Parses PDF uploads, matches structure, assesses ATS standards, and flags missing industry skills.
4. **Study Plan Generator:** Combines past mock interview data, isolates weak conceptual areas, and drafts a sequential 7-day preparation study calendar.
5. **Session History:** A central repository containing detailed logs of all previous mock interview sessions.
6. **Analytics Dashboard:** Renders interactive performance graphs and radar charts comparing skills and progress over time.
7. **Book Interviewer:** Lets students browse verified human interviewers, view service types, and select available slots.
8. **Razorpay Payments & Billing:** Facilitates safe checkout for session bookings and upgrades to premium tiers (Pro/Elite).
9. **Job Board:** A localized database of current corporate job vacancies, with direct resume-submission features.
10. **Community Forum:** A peer-to-peer discussion system with categorizable posts, comments, and upvoting mechanics.
11. **Resource Library:** A structured index of study guides, sample papers, video tutorials, and articles.
12. **Notification System:** A real-time, bell-notified pipeline updating students on booking confirmations, job shortlists, and system notices.
13. **Profile Settings:** Manages account configurations, profile photo uploads (backed by Cloudinary), and verified contact information.

### 6.2. Interviewer Module (4 Sub-modules)
- **Profile & Experience Management:** Allows interviewers to showcase their corporate title, bio, hourly rates, and technical specialties.
- **Service Creation:** Custom-define interview services (e.g., "System Design Deep-dive", "HR Mock Interview") with durations and pricing.
- **Slot Scheduling:** A weekly calendar planner allowing interviewers to insert and open available slots for bookings.
- **Booking Registry:** A consolidated ledger showing upcoming and completed student sessions, detailing notes and timing.

### 6.3. Company Module (3 Sub-modules)
- **Job Posting Panel:** Full CRUD (Create, Read, Update, Delete) capability on job vacancies, including required skills, description, and salary.
- **Candidate Pipeline:** A tracking dashboard allowing HR managers to view student applications, download ATS resumes, and toggle candidate states between "Applied", "Shortlisted", and "Rejected".
- **Company Profile:** Showcases company size, sector, website, and cultural description.

### 6.4. Admin Module (5 Integrated Tabs)
- **System Overview:** Displays real-time aggregate charts of total users, interview sessions, active bookings, and resume uploads.
- **User Moderation:** Allows admins to search, review accounts, demote/promote users, or suspend problematic accounts.
- **Question Bank Manager:** CRUD interface for standardizing, tagging, and categorizing systemic interview questions.
- **Job Moderation:** Review queue to flag and take down misleading or spam company job postings.
- **Configuration Panel:** Review and verify environment configuration health and coordinate system parameters.

---

## 7. Database Design

PrepEdge stores high-integrity relational and document-based data across **12 key MongoDB collections**, managed programmatically via **Mongoose ODM**:

```
                       ┌──────────────┐             ┌──────────────┐
                       │     User     │             │ RateLimitCtr │
                       └──────┬───────┘             └──────────────┘
                              │
         ┌────────────┬───────┼───────┬────────────┬─────────────┐
         │            │       │       │            │             │
  ┌──────▼──────┐  ┌──▼───┐┌──▼───┐┌──▼───┐ ┌──────▼──────┐┌─────▼───────┐
  │ CoachMemory │  │Session││Resume││Post │ │ Subscription││Notification │
  └─────────────┘  └───────┘└──────┘└─────┘ └─────────────┘└─────────────┘
                              │
               ┌──────────────┼───────────────────────────┐
               │              │                           │
        ┌──────▼──────┐┌──────▼──────┐             ┌──────▼──────┐
        │ Interviewer ││  TimeSlot   │             │ JobListing  │
        │   Service   │└──────┬──────┘             └──────┬──────┘
        └──────┬──────┘       │                           │
               │              │                           │
               └──────┬───────┘                     ┌─────▼───────┐
                      ▼                             │  JobApply   │
               ┌──────────────┐                     └─────────────┘
               │   Booking    │
               └──────────────┘
```

### 7.1. Database Collections Dictionary
1. **users:** Standardized profiles containing credentials (hashed via bcrypt), account types (student, interviewer, company, admin), active tier, and usage metrics.
2. **sessions:** Records student mock interviews, embedding user answers, individual LangChain evaluation metrics, and final averages.
3. **questions:** A master repository of role-specific questions containing technical tags, difficulty bounds, and analytical focus markers.
4. **resumes:** Stores binary paths, target career tracks, extracted plaintext, parsed JSON structures, and ATS scoreboards.
5. **interviewerServices:** Details the offerings created by expert interviewers, including pricing structures and durations.
6. **timeSlots:** Individual calendar blocks mapped to specific interviewers, tracking availability and booking statuses.
7. **bookings:** Matches students, interviewers, and booking services to a designated slot, recording payments and Razorpay transaction keys.
8. **jobListings:** Houses job details posted by hiring companies, tracking requirements, applicant counts, and publication states.
9. **jobApplications:** Links candidates (students) to specific job vacancies, tracking target resumes and HR workflow statuses.
10. **communityPosts:** Contains text posts written by users, tracking upvote collections and embedded answer arrays.
11. **notifications:** Individual operational logs sent to specific users, tracking actions and read flags.
12. **coachMemories:** Retains the conversation thread logs and current summarizations for user conversations with the AI Coach.

---

## 8. Technology Stack and Justification

### 8.1. Software Components
- **Frontend Framework:** Next.js 14 (App Router) & React 18  
  *Justification:* Provides dynamic Server-Side Rendering (SSR) for blazing-fast page loads and initial SEO generation, along with Next.js API routing to construct backend logic under a single, cohesive repository.
- **Styling & Transitions:** Tailwind CSS & Framer Motion  
  *Justification:* Tailwind CSS provides modern, responsive layouts using native utility classes. Framer Motion drives fluid, highly polished page transitions and interactive micro-animations.
- **Database Engine:** MongoDB Atlas (Mongoose ODM)  
  *Justification:* The document model is perfect for handling highly nested, polymorphic records such as detailed AI evaluations, interview logs, and conversation threads.
- **AI Orchestration & LLM Engine:** LangChain 1.x & Groq API (Llama-3.3-70B)  
  *Justification:* LangChain simplifies complex LLM workflows (prompt templates, output parsers, and memory summaries). Groq Cloud delivers ultra-low latency response times (often sub-second), making AI interactions feel realistic and instantaneous.
- **E-Commerce Integration:** Razorpay Payment Gateway  
  *Justification:* The leading financial processor in India, providing seamless UPI, card, and net banking collections, backed by server-side webhook signature verification.
- **File Storage:** Cloudinary CDN  
  *Justification:* Automates file transformations, optimizes size, and hosts resumes and profile pictures with high-availability cloud links.

---

## 9. Hardware & Software Requirements

To successfully develop, run, and scale PrepEdge, the following environment specifications are recommended:

### 9.1. Software Requirements
- **Operating System:** Windows 10/11, macOS Sequoia, or Ubuntu Linux 22.04 LTS
- **Language Environment:** Node.js Runtime Engine (v18.x or above)
- **Package Manager:** npm (v9.x or above) or pnpm
- **Integrated Development Environment (IDE):** Visual Studio Code (VS Code)
- **Database Compass Tool:** MongoDB Compass / Atlas Web Dashboard
- **Web Browser:** Google Chrome v120+, Mozilla Firefox, or Microsoft Edge (with full developer tools)
- **API Testing Tool:** Postman or Thunder Client VS Code extension

### 9.2. Hardware Requirements
- **Processor:** Intel Core i5/i7 (10th Generation or above) or AMD Ryzen 5/7
- **Random Access Memory (RAM):** Minimum 8 GB (16 GB highly recommended for handling concurrent compilation and local database instances)
- **Storage:** 256 GB Solid State Drive (SSD) with at least 20 GB of free space
- **Network Interface:** Active broadband internet connection (crucial for executing real-time cloud API requests to Groq, MongoDB Atlas, Cloudinary, and Razorpay)

---

## 10. System Testing and Verification Plan

To verify stability, reliability, and security, PrepEdge implements a strict, multi-stage testing methodology:

### 10.1. Automated Testing Framework (Jest & RTL)
- **Unit Testing:** Validates isolated utility files such as JWT token operations (`lib/auth.js`), rate limiting calculators (`lib/rate-limit.js`), and subscription validators (`lib/usage.js`).
- **Component Testing:** Uses React Testing Library to verify that interactive components (e.g., custom buttons, notification bells, cards) render properly and handle mock click states.
- **API Route Integration Tests:** Exercises local Next.js api routes utilizing mock requests and responses to test registration, login, and interview session pipelines.
- **CI/CD Quality Gate:** A GitHub Actions workflow (`.github/workflows/ci.yml`) automatically executes on every branch push, verifying code linting (`eslint`), checking production compilations (`next build`), and running Jest test suites.

### 10.2. Manual Testing Protocols
- **Cross-Role Flow Validations:** Manual end-to-end checking of primary workflows, such as registering a student, completing an AI mock interview, viewing analytics, updating settings, scheduling a slot as an interviewer, booking that slot as a student, and reviewing the candidate within the company panel.
- **Sandbox Payment Verification:** Employs Razorpay's specialized testing credentials to verify correct order creations, secure checkout forms, signature validations, and mock payment outcomes.
- **LLM Error Tolerance:** Verifies that when network requests to Groq fail or exceed time bounds, the middleware gracefully falls back to the local, rule-based keyword matching engine without crashing the user's interview session.

---

## 11. Expected Outcomes

Upon completion, **PrepEdge** will deliver the following key results:
1. **Fully Live Unified Platform:** A secure, production-grade application matching students, interviewers, and recruiters.
2. **Sub-Second AI Insights:** Real-time AI evaluations and feedback loops that increase candidate preparation efficiency.
3. **Optimized Resumes:** Actionable resume checks that help candidates optimize their records for modern corporate ATS checks.
4. **Verified Career Marketplace:** A structured, trust-based mentoring marketplace with verified booking slots and Razorpay integrations.
5. **Robust Administrative Oversight:** An admin console that allows monitoring of platform health, question additions, and moderation of job posts.

---

## 12. Conclusion & Future Scope

### 12.1. Conclusion
PrepEdge successfully addresses the fragmented nature of traditional career preparation by introducing an all-in-one ecosystem that blends advanced artificial intelligence with human mentorship. By utilizing the fast inference capabilities of Groq APIs, the structured orchestration of LangChain, the scalability of MongoDB, and the stability of Next.js, PrepEdge delivers a premium, responsive user experience that bridges the gap between study and employment.

### 12.2. Future Scope
- **Integrated WebRTC Video Conferencing:** Move from offline mock interviews to in-app, live video-call integrations for booked interviewer slots.
- **Calendar Synchronization:** Integrate Google Calendar and Microsoft Outlook APIs to automatically sync slot schedules and bookings.
- **Push Notification Pipelines:** Incorporate Web Push and SMS notifications via Twilio to alert users instantly about scheduled meetings and status updates.
- **Advanced Applicant Analytics:** Provide recruiters with visual charts and AI-derived capability scores summarizing the applicant pool.
- **Interviewer Reputation System:** Incorporate stars and qualitative reviews for interviewer profiles to increase platform trust.
- **Enterprise SaaS Integration:** Offer corporate packages for universities and bootcamps to manage cohort-wide placement activities.
