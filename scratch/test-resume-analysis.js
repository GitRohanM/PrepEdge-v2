require('dotenv').config();
const { analyzeResume } = require('../services/langchain');

async function test() {
  const dummyResume = `
Rohan Manav
Email: rohan@prepedge.com
Phone: +91 9999999999
Github: https://github.com/rohanmanav

Professional Summary:
Full Stack Developer with 2 years of experience building React and Node.js web applications. Experienced in Docker and MongoDB.

Education:
B.Tech in Computer Science, IIT Bombay, 2022-2026. GPA: 8.7/10

Experience:
Software Engineer Intern at Razorpay (May 2025 - July 2025)
- Developed rate-limiting middleware using Redis, reducing API errors by 32%.
- Optimized database queries, increasing response times by 15%.

Projects:
- CollabDocs: Collaborative editor using CRDTs and WebSockets.
- Lexa: LSP for educational programming language built in Go.

Skills:
React, Node.js, Express, JavaScript, TypeScript, MongoDB, Redis, Docker, Go, Git, SQL
  `;

  console.log('Running analyzeResume...');
  try {
    const start = Date.now();
    const result = await analyzeResume(dummyResume, 'Full Stack Developer', ['React', 'Node.js', 'MongoDB', 'Redis', 'Docker', 'Go', 'Git']);
    console.log('Result retrieved successfully in', (Date.now() - start)/1000, 'seconds');
    console.log('Fallback used:', !!result._fallback);
    console.log('Overall Score:', result.scores?.overall);
    console.log('Matched Skills:', result.matchedSkills);
    console.log('Missing Skills:', result.missingSkills);
    console.log('Recommendations:', result.recommendations);
    console.log('Section Feedback:', result.sectionFeedback);
  } catch (err) {
    console.error('Fatal test error:', err);
  }
}

test();
