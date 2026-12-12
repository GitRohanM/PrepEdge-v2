# PrepEdge Submission Checklist

Use this checklist in the final 4 weeks before submission.

## Week 1: Stabilize the Product

- Verify signup, login, logout, forgot password, and email verification
- Verify student dashboard flows end to end
- Verify interviewer dashboard flows end to end
- Verify company dashboard flows end to end
- Verify admin dashboard flows end to end
- Verify profile photo upload and persistence
- Verify booking flow with Razorpay test mode
- Verify contact form and email flow
- Verify AI coach, mock interview, resume analysis, and study plan flows
- Fix any visible UI bugs, broken links, and console errors

## Week 2: Prepare Documentation

- Write title page, certificate, declaration, and acknowledgement
- Write abstract and problem statement
- Write objectives and scope
- Write existing system vs proposed system
- Write technology stack justification
- Write module descriptions
- Create architecture diagram
- Create ER diagram / database schema diagram
- Create use case diagram
- Create data flow diagram
- Create sequence diagram for booking/payment flow
- **NEW:** Include API documentation (`docs/api-documentation.md`)
- **NEW:** Include deployment guide (`docs/deployment-guide.md`)

## Week 3: Testing and Quality Assurance

- Prepare test cases for each module
- Capture screenshots for all major pages
- Capture screenshots for successful test flows
- Add performance/security/validation notes
- Write results and discussion section
- Write limitations and future enhancements
- **NEW:** Implement Jest testing framework
- **NEW:** Add comprehensive test suite (components, API, middleware)
- **NEW:** Run test coverage analysis
- **NEW:** Add error boundaries for crash prevention
- **NEW:** Implement performance monitoring

## Week 4: Final Submission Prep

- Deploy the application or prepare a local demo build
- Ensure `.env` is complete for demo day
- Test your exact demo flow without changes
- Prepare viva answers
- Prepare PPT slides
- Prepare a short 5 to 8 minute demo sequence
- **NEW:** Run security audit (`npm run audit`)
- **NEW:** Verify CI/CD pipeline
- **NEW:** Test all critical user flows with automated tests

## Must-Have Screenshots

### Core Features
- [ ] Student dashboard overview
- [ ] Mock interview in progress
- [ ] AI coach conversation
- [ ] Resume analysis results
- [ ] Job board with applications
- [ ] Booking confirmation with payment
- [ ] Interviewer dashboard
- [ ] Company job posting
- [ ] Admin panel
- [ ] Notification system

### Testing & Quality
- [ ] Test coverage report
- [ ] Performance monitor (development)
- [ ] Error boundary demonstration
- [ ] CI/CD pipeline status
- [ ] Security audit results

## Quality Gates (Must Pass)

- [ ] `npm run lint` - No ESLint errors
- [ ] `npm run build` - Successful production build
- [ ] `npm run test` - All tests passing
- [ ] `npm run audit` - Security audit clean
- [ ] Manual testing - All user flows working
- [ ] Performance - Page load < 3 seconds
- [ ] Accessibility - WCAG AA compliance
- [ ] Mobile responsive - Works on all devices

- Home page
- Signup page
- Login page
- Email verification
- Student dashboard
- Mock interview flow
- AI feedback/result page
- Resume analysis page
- AI coach page
- Study plan page
- Job board
- Interviewer dashboard
- Interviewer services page
- Interviewer slots page
- Student booking page
- Razorpay checkout test mode
- Student bookings page
- Company dashboard
- Company jobs page
- Company candidates page
- Admin dashboard

## Must-Have Report Sections

- Abstract
- Introduction
- Problem Statement
- Objectives
- Literature / Existing System Study
- Proposed System
- Requirements Analysis
- System Design
- Database Design
- Implementation Details
- Testing
- Results
- Conclusion
- Future Scope
- References

## Must-Have Demo Flow

- Start at landing page
- Register/login as student
- Show mock interview + result
- Show resume analysis
- Show AI coach
- Switch to interviewer and show services + slots
- Switch back to student and book a slot
- Show payment test flow
- Show company module
- Show admin module

## High-Marks Focus

- Show that the project solves a real problem
- Emphasize multi-role architecture
- Emphasize AI integration
- Emphasize payment integration
- Emphasize authentication and verification
- Emphasize real-world deployment readiness
- Emphasize database-backed persistence and validation

## Avoid Before Submission

- Do not add large risky features in the final week
- Do not redesign major UI sections late
- Do not change authentication flow right before viva
- Do not depend on unstable internet-only demo paths without a fallback
