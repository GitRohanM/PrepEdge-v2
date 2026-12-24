/** An example result, because nobody can upload a resume in the demo. */
export const SAMPLE_RESUME = {
  originalFilename: 'my-cv.pdf', targetRole: 'Frontend Engineer',
  scores: { ats: 74, skills: 68, format: 81, content: 59, overall: 70 }, matchedSkills: ['React', 'JavaScript', 'CSS', 'Git'], missingSkills: ['TypeScript', 'Testing', 'Accessibility'],
  recommendations: ['Give one number for each project: users, speed or time saved', 'Move your projects above your coursework', 'Name the tests you wrote'],
  hiringRecommendation: 'Yes', topStrengths: ['Projects that fit the role', 'A clear one-page layout'], criticalGaps: ['No results or numbers', 'No tests mentioned'],
  aiSummary: 'A tidy CV with relevant projects. It says what you built but rarely what changed because of it.',
  sectionFeedback: { summary: 'Say which role you want in the first line.', experience: 'Start each point with what you did, then the result.', skills: 'Group them into languages, tools and libraries.', education: 'Fine as it is.', formatting: 'Clear headings and one page. Keep it that way.' },
};
