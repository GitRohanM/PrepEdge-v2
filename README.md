# PrepEdge — AI-Powered Interview Preparation Platform

<p align="center">
  <img src="docs/assets/logo-placeholder.png" alt="PrepEdge Logo" width="120" />
</p>

<p align="center">
  <strong>A multi-role platform for interview preparation, resume analysis, and career growth</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-14-black?logo=next.js" alt="Next.js 14" />
  <img src="https://img.shields.io/badge/MongoDB-8.x-green?logo=mongodb" alt="MongoDB" />
  <img src="https://img.shields.io/badge/LangChain-1.x-blue?logo=langchain" alt="LangChain" />
  <img src="https://img.shields.io/badge/Razorpay-Integrated-orange" alt="Razorpay" />
  <img src="https://img.shields.io/badge/License-MIT-yellow" alt="License" />
</p>

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Testing](#testing)
- [API Documentation](#api-documentation)
- [Screenshots](#screenshots)
- [Contributing](#contributing)

---

## Overview

PrepEdge is a full-stack interview preparation platform designed for the Indian tech hiring ecosystem. It serves **four distinct user roles** — Students, Interviewers, Companies, and Admins — each with dedicated dashboards and workflows.

The platform leverages **LangChain with Groq LLMs** to provide AI-powered interview evaluation, resume analysis, personalized coaching, and study plan generation. It integrates **Razorpay** for subscription billing and interviewer booking payments.

### Problem Statement

Fresh graduates and job seekers in India lack access to:
- Personalized mock interview practice with intelligent feedback
- Professional resume analysis against ATS systems
- Direct access to experienced interviewers for 1-on-1 sessions
- A unified platform connecting students, interviewers, and hiring companies

PrepEdge solves this by combining AI-driven self-preparation tools with a marketplace connecting all three stakeholders.

---

## Key Features

### Student Dashboard (13 modules)
| Module | Description |
|--------|-------------|
| **AI Mock Interviews** | Practice interviews with AI-generated questions, real-time evaluation across 8 dimensions |
| **AI Coach** | Persistent conversational coach with memory (LangChain + conversation summarization) |
| **Resume Analyzer** | PDF parsing + AI scoring (ATS, skills match, formatting, content) with actionable recommendations |
| **Study Plan Generator** | Personalized 7-day plans based on weak areas detected from past sessions |
| **Session History** | Complete history with detailed scorecards, grade breakdowns, and progress tracking |
| **Analytics Dashboard** | Visual performance trends, dimension-wise radar charts, improvement tracking |
| **Book Interviewer** | Browse interviewers, select time slots, and pay via Razorpay |
| **Job Board** | Browse company-posted jobs, apply with resume, track application status |
| **Community Forum** | Post questions, upvote, reply — peer discussion and knowledge sharing |
| **Resource Library** | Curated learning resources (PDFs, videos, articles) by category |
| **Billing & Plans** | Free/Pro/Elite subscription tiers with usage quota enforcement |
| **Profile Management** | Photo upload (Cloudinary), skills, education, links |
| **Notifications** | Real-time notification bell for bookings, applications, and system events |

### Interviewer Dashboard (4 modules)
- **Service Management** — Define interview types, duration, pricing
- **Slot Management** — Set available time slots for bookings
- **Booking Management** — View, confirm, and manage student bookings
- **Profile & Bio** — Showcase expertise, company, experience

### Company Dashboard (3 modules)
- **Job Posting** — Create and manage job listings with skills and salary
- **Candidate Pipeline** — View applicants, shortlist, reject with status tracking
- **Company Profile** — Industry, size, description, website

### Admin Panel (5 tabs)
- **Overview** — Platform-wide metrics (users, sessions, resumes, scores)
- **User Management** — Search, filter, promote/demote admins, enable/disable accounts
- **Question Bank** — Add, categorize, and manage interview questions
- **Job Moderation** — Review and remove inappropriate job listings
- **Settings** — Environment config reference and admin promotion guide

### AI/ML Features (LangChain Integration)
- **Answer Evaluation** — 8-dimension scoring with structured output (Zod schemas)
- **Resume Analysis** — ATS scoring, skill gap detection, section-level feedback
- **Question Generation** — Role-specific, difficulty-calibrated, with key concepts
- **AI Coach** — Conversation memory with automatic summarization for context window management
- **Study Plan** — Sequential chain (weak area analysis → plan generation)

### Security & Infrastructure
- JWT-based authentication with access/refresh token rotation
- OAuth 2.0 (Google, GitHub) via NextAuth.js
- Email verification and password reset flows (Resend + Nodemailer)
- MongoDB-backed distributed rate limiting
- Input validation with Zod on all API routes
- Role-based access control middleware
- Subscription plan enforcement with usage quotas

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT (Browser)                             │
│   Next.js 14 App Router │ React 18 │ Tailwind CSS │ Framer Motion   │
└────────────────────────────────┬────────────────────────────────────┘
                                 │ HTTPS
┌────────────────────────────────▼────────────────────────────────────┐
│                      NEXT.JS API ROUTES                              │
│  ┌──────────┐  ┌──────────┐  ┌───────────┐  ┌──────────────────┐   │
│  │   Auth   │  │Interview │  │  Resume   │  │  Bookings/Jobs   │   │
│  │ (JWT +   │  │ (Start,  │  │ (Upload,  │  │  (CRUD, Apply,   │   │
│  │  OAuth)  │  │  Answer, │  │  Analyse) │  │   Payment)       │   │
│  └────┬─────┘  │  Complete)│  └─────┬─────┘  └────────┬─────────┘   │
│       │        └─────┬─────┘        │                  │             │
│  ┌────▼──────────────▼──────────────▼──────────────────▼─────────┐  │
│  │              MIDDLEWARE LAYER                                   │  │
│  │  Auth Verification │ Rate Limiting │ Validation │ Plan Checks  │  │
│  └───────────────────────────────┬───────────────────────────────┘  │
└──────────────────────────────────┼──────────────────────────────────┘
                                   │
          ┌────────────────────────┼────────────────────────┐
          │                        │                        │
┌─────────▼──────────┐  ┌─────────▼──────────┐  ┌─────────▼──────────┐
│   MongoDB Atlas     │  │   LangChain/Groq   │  │   External APIs    │
│                     │  │                     │  │                     │
│ • Users             │  │ • ChatGroq (LLM)   │  │ • Razorpay         │
│ • Sessions          │  │ • StructuredOutput  │  │ • Cloudinary       │
│ • Resumes           │  │ • RunnableSequence  │  │ • Google OAuth     │
│ • Questions         │  │ • ConvMemory       │  │ • GitHub OAuth     │
│ • Bookings          │  │ • Zod Schemas      │  │ • Resend Email     │
│ • Jobs/Applications │  │                     │  │ • Nodemailer       │
│ • Notifications     │  │                     │  │                     │
│ • CoachMemory       │  │                     │  │                     │
│ • Subscriptions     │  │                     │  │                     │
│ • RateLimitCounters │  │                     │  │                     │
└─────────────────────┘  └─────────────────────┘  └─────────────────────┘
```

> For detailed architecture diagrams (ER diagram, sequence diagrams, component hierarchy), see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | Next.js 14 (App Router), React 18, Tailwind CSS | SSR/CSR hybrid, component-based UI |
| **UI Components** | Radix UI, Lucide Icons, Framer Motion, Recharts | Accessible primitives, animations, data viz |
| **Backend** | Next.js API Routes (Node.js) | RESTful APIs, server-side logic |
| **Database** | MongoDB Atlas + Mongoose 8 | Document store with ODM, indexing |
| **AI/ML** | LangChain 1.x, @langchain/groq, Zod | LLM orchestration, structured outputs |
| **LLM Provider** | Groq (Llama 3.3 70B) | Fast inference for real-time evaluation |
| **Authentication** | JWT + NextAuth.js 4 | Token-based auth + OAuth providers |
| **Payments** | Razorpay | Subscriptions + booking payments (INR) |
| **Email** | Resend + Nodemailer | Transactional email (verification, reset) |
| **File Storage** | Cloudinary | Profile photos, resume storage |
| **PDF Processing** | pdf-parse | Resume text extraction |
| **Testing** | Jest + React Testing Library | Unit and component testing |
| **CI/CD** | GitHub Actions | Automated lint, build, test pipeline |
| **3D Graphics** | Three.js | Landing page 3D visual effects |

---

## Project Structure

```
PrepEdge_v1/
├── app/                          # Next.js 14 App Router
│   ├── admin/                    # Admin panel (layout + page with 5 tabs)
│   ├── api/                      # 20+ API route groups
│   │   ├── auth/                 # Login, register, OAuth, verify, reset
│   │   ├── interviews/           # Start, answer, complete, sessions
│   │   ├── resume/               # Upload and AI analysis
│   │   ├── coach/                # AI coach conversation
│   │   ├── bookings/             # Create, list user bookings
│   │   ├── jobs/                 # List jobs, apply
│   │   ├── company/              # Company job CRUD, applicants
│   │   ├── community/            # Posts, replies
│   │   ├── notifications/        # CRUD notifications
│   │   ├── admin/                # Stats, users, questions management
│   │   └── ...
│   ├── dashboard/                # Student dashboard (13 sub-routes)
│   ├── company/                  # Company portal (3 sub-routes)
│   ├── interviewer/              # Interviewer portal (4 sub-routes)
│   ├── auth/ login/ signup/      # Authentication pages
│   ├── pricing/                  # Subscription plans page
│   └── layout.js                 # Root layout with providers
├── components/
│   ├── ui/                       # Reusable UI components (buttons, cards, notification-bell)
│   └── 3d/                       # Three.js 3D components for landing page
├── lib/                          # Core utilities
│   ├── models.js                 # 12 Mongoose schemas (User, Session, Resume, etc.)
│   ├── auth.js                   # JWT token creation/verification
│   ├── auth-options.js           # NextAuth configuration
│   ├── db.js                     # MongoDB connection singleton
│   ├── middleware.js             # Auth, rate-limit, validation middleware
│   ├── rate-limit.js             # Distributed rate limiting (MongoDB-backed)
│   ├── plans.js                  # Subscription plan definitions & enforcement
│   ├── usage.js                  # Usage quota tracking
│   ├── email.js                  # Email sending (Resend + Nodemailer)
│   ├── validation.js             # Zod validation schemas
│   ├── logger.js                 # Structured logging
│   └── seed.js                   # Database seeding scripts
├── services/
│   └── langchain.js              # AI service (5 LangChain chains + fallbacks)
├── __tests__/                    # Jest test suites
├── docs/                         # Architecture & design documentation
├── .github/workflows/ci.yml      # GitHub Actions CI pipeline
├── vercel.json                   # Vercel deployment configuration
└── package.json                  # Dependencies & scripts
```

---

## Getting Started

### Prerequisites

- **Node.js** 18+ 
- **MongoDB Atlas** account (free tier works)
- **Groq API key** (free at [console.groq.com](https://console.groq.com))
- **Razorpay** account (test mode for development)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/GitRohanM/PrepEdge_v1.git
cd PrepEdge_v1

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env
# Edit .env with your credentials (see Environment Variables section)

# 4. Seed the database (optional — adds sample questions)
npm run seed

# 5. Start the development server
npm run dev
```

The app will be available at `http://localhost:3000`.

### First-Time Admin Setup

```bash
# After registering a user, promote to admin:
curl -X POST http://localhost:3000/api/admin/make-admin \
  -H "Content-Type: application/json" \
  -d '{"email": "your@email.com", "secret": "YOUR_ADMIN_SECRET"}'
```

---

## Environment Variables

See [`.env.example`](.env.example) for the full template. Key variables:

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `JWT_ACCESS_SECRET` | Yes | 64-char secret for access tokens |
| `JWT_REFRESH_SECRET` | Yes | 64-char secret for refresh tokens |
| `NEXTAUTH_SECRET` | Yes | Random 32-char string for NextAuth |
| `NEXTAUTH_URL` | Yes | Base URL (http://localhost:3000 for dev) |
| `ADMIN_SECRET` | Yes | Secret key for admin promotion endpoint |
| `GROQ_API_KEY` | Yes | Groq API key for LangChain AI features |
| `NEXT_PUBLIC_BASE_URL` | Yes | Public-facing base URL |
| `GOOGLE_CLIENT_ID` | OAuth | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | OAuth | Google OAuth client secret |
| `GITHUB_CLIENT_ID` | OAuth | GitHub OAuth client ID |
| `GITHUB_CLIENT_SECRET` | OAuth | GitHub OAuth client secret |
| `RAZORPAY_KEY_ID` | Payments | Razorpay key ID |
| `RAZORPAY_KEY_SECRET` | Payments | Razorpay key secret |
| `RAZORPAY_WEBHOOK_SECRET` | Payments | Razorpay webhook verification |
| `RESEND_API_KEY` | Email | Resend API key for transactional email |
| `CLOUDINARY_CLOUD_NAME` | Storage | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Storage | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Storage | Cloudinary API secret |

---

## Deployment

### Vercel (Recommended)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

Or connect the GitHub repository directly in the [Vercel Dashboard](https://vercel.com/dashboard). The included `vercel.json` configures:
- Build settings for Next.js 14
- API route timeout (30s for AI operations)
- Security headers (XSS, Content-Type, Frame)
- Caching for static assets

### Environment Setup on Vercel
1. Go to Project Settings → Environment Variables
2. Add all variables from `.env.example`
3. Set `NEXT_PUBLIC_BASE_URL` to your production domain
4. Configure Razorpay webhooks to point to `https://yourdomain.com/api/razorpay/webhook`

---

## Testing

```bash
# Run all tests
npm test

# Run with coverage report
npm run test:coverage

# Run CI mode (non-interactive)
npm run test:ci

# Full quality check (lint + build + test)
npm run check
```

### Test Coverage Areas
- API route handlers (auth, interviews, validation)
- Middleware (authentication, rate limiting)
- UI components (buttons, notification bell)
- LangChain service integration
- Subscription plan logic

---

## API Documentation

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user (student/interviewer/company) |
| POST | `/api/auth/login` | Login with email/password |
| POST | `/api/auth/logout` | Logout (clear tokens) |
| GET | `/api/auth/me` | Get current user profile |
| POST | `/api/auth/forgot-password` | Send password reset email |
| POST | `/api/auth/reset-password` | Reset password with token |
| GET | `/api/auth/verify-email` | Verify email address |

### Interviews
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/interviews/start` | Start new interview session |
| POST | `/api/interviews/answer` | Submit answer for AI evaluation |
| POST | `/api/interviews/complete` | Complete session, compute summary |
| GET | `/api/interviews/sessions` | Get user's session history |

### Resume
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/resume/analyze` | Upload PDF and get AI analysis |
| GET | `/api/resume/history` | Get past resume analyses |

### Jobs & Bookings
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/jobs` | List active job postings |
| POST | `/api/jobs/apply` | Apply to a job |
| POST | `/api/bookings/create` | Book an interviewer slot |
| GET | `/api/bookings/mine` | Get user's bookings |

> Full API documentation with request/response schemas available in [`docs/API.md`](docs/API.md).

---

## Screenshots

> Screenshots of the running application

| Screen | Preview |
|--------|---------|
| Landing Page | ![Landing](docs/assets/screenshots/landing.png) |
| Student Dashboard | ![Dashboard](docs/assets/screenshots/dashboard.png) |
| AI Mock Interview | ![Interview](docs/assets/screenshots/interview.png) |
| Resume Analysis | ![Resume](docs/assets/screenshots/resume-analysis.png) |
| AI Coach | ![Coach](docs/assets/screenshots/coach.png) |
| Interviewer Portal | ![Interviewer](docs/assets/screenshots/interviewer.png) |
| Company Portal | ![Company](docs/assets/screenshots/company.png) |
| Admin Panel | ![Admin](docs/assets/screenshots/admin.png) |

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## License

This project is developed as part of an MCA program academic project. All rights reserved.

---

<p align="center">
  Built with Next.js, LangChain, and MongoDB
</p>
