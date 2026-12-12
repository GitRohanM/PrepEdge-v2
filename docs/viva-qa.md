# PrepEdge Viva Questions and Answers

## 1. What is the aim of your project?

The aim of PrepEdge is to provide a unified AI-powered interview preparation platform where students can practice interviews, analyze resumes, receive personalized guidance, book expert sessions, and explore jobs, while interviewers, companies, and admins use dedicated dashboards.

## 2. Why did you choose this problem?

Interview preparation is often fragmented. Students use separate platforms for mock interviews, resumes, learning resources, coaching, and jobs. I wanted to build one integrated system that solves this problem in a practical and scalable way.

## 3. What technologies did you use?

- Next.js 14
- React
- MongoDB
- Mongoose
- LangChain
- Groq
- Razorpay
- JWT authentication
- NextAuth OAuth
- Tailwind/CSS-based UI

## 4. Why did you choose Next.js?

Next.js supports both frontend rendering and backend API routes in one project, which reduces complexity and makes role-based dashboards and server-side APIs easier to manage.

## 5. Why did you choose MongoDB?

MongoDB is suitable because the system stores flexible user profiles, AI-generated session data, bookings, resources, jobs, and nested documents such as interview answers and analytics.

## 6. What are the modules of your project?

- Student module
- Interviewer module
- Company module
- Admin module
- AI module
- Payment module

## 7. How does authentication work?

The system uses JWT-based authentication for local accounts and OAuth through Google and GitHub using NextAuth. It also supports email verification before important actions.

## 8. How does the AI mock interview feature work?

The user selects role and difficulty. The system fetches questions from the database, and if needed it generates more using AI. The user answers, and the answer is evaluated on multiple dimensions like clarity, depth, relevance, and problem-solving approach.

## 9. How does resume analysis work?

The user uploads a resume file. The text is extracted, then sent through an AI analysis pipeline which scores it for ATS compatibility, identifies matched and missing skills, and suggests improvements.

## 10. How does the AI coach work?

The AI coach accepts user questions and uses stored conversation memory plus user context such as role and experience. It provides targeted guidance and now stores memory persistently in the database.

## 11. How does payment integration work?

The student selects an interviewer, service, and slot. The app creates a Razorpay order, opens checkout, verifies payment signature, and creates a booking. Webhook handling is also added for server-side payment event updates.

## 12. What security measures are used?

- input validation
- role-based authorization
- email verification
- protected APIs
- persistent rate limiting
- webhook signature verification
- booking duplicate checks

## 13. What is the role of the admin module?

The admin can monitor platform activity, manage users, manage questions, and maintain control over the system.

## 14. What are the limitations of your current project?

- local development still needs external providers for full production behavior
- some advanced enterprise features are future scope
- some UI areas can still be further optimized

## 15. What future enhancements can be added?

- live video interview support
- calendar integration
- push/email notification workflows
- advanced company analytics
- interviewer review system
- multi-language support

## 16. What makes this project different from simple CRUD projects?

It is not just CRUD. It combines role-based architecture, AI features, file handling, authentication, analytics, payments, persistent conversational memory, and real-world booking workflows.

## 17. What challenges did you face?

- designing a multi-role architecture
- integrating AI features reliably
- managing payment and booking consistency
- building persistent state for sessions, bookings, and profile data
- improving production readiness

## 18. How did you test the system?

I tested each core module manually with functional test cases, including login, interview flow, resume upload, booking flow, and role-based dashboards. I also verified the production build and validation paths.

## 19. Why is this a good MCA major project?

Because it demonstrates full-stack development, database design, AI integration, real-world business workflows, security, payment handling, and deployment readiness in one practical application.

## 20. What should you say if the examiner asks “What is innovative here?”

The innovation is not just one feature. It is the integration of AI mock interviewing, persistent coaching, resume analysis, expert booking, multi-role dashboards, and hiring workflows into a single cohesive platform.
