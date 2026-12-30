// Some names are saved with British spelling. Everything people read is American. A study plan gets the longer names
// of the skills from the AI, and the dashboard shows the short ones (lib/practice/student-progress.js).
const shown = {
  Behavioural: 'Behavioral', 'Communication Clarity': 'Communication', 'Concept Understanding': 'Technical ability',
  'Problem-Solving': 'Problem solving', 'Real-World Application': 'Practical application',
};

/** How a saved topic or category is written on the screen. */
export const topicName = topic => shown[topic] || topic;
