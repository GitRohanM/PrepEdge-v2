// Counts as an AI score, so the demo can show how sharing an average works.
const SOURCE = 'groq/example';
const clamp = value => Math.max(0, Math.min(100, Math.round(value)));

// Communication stays the weakest skill, so the dashboard has something clear to suggest.
const LEAN = { communicationClarity: -14, conceptUnderstanding: 6, problemSolvingApproach: 2, realWorldApplication: -5, clarity: -8, depth: 0, relevance: 7 };
const marks = score => Object.fromEntries(Object.entries({ score: 0, ...LEAN }).map(([key, lean]) => [key, clamp(score + lean)]));

const QUESTIONS = {
  closures: {
    text: 'Explain closures. Describe a feature or a bug where you met one.', category: 'JavaScript', keyConcepts: ['scope', 'function', 'variable', 'callback'],
    weak: ['A closure is when a function is inside another function. I have seen it in React.', 'You named the idea but did not say what the inner function remembers, or why that is useful.', [], ['Say what the inner function keeps access to', 'Add one example from your own code'], ['function']],
    strong: ['A closure is a function that keeps access to the variables around it, even after the outer function has finished. I once had a click counter where every handler showed the last value, because they all shared one variable. Using let gave each handler its own.', 'Clear definition, and a real bug with its cause and its fix.', ['Defines closures precisely', 'Explains a real bug'], ['Mention how closures can keep memory in use'], ['scope', 'function', 'variable']],
  },
  renders: {
    text: 'When does a React component render again? How do you avoid renders it doesn’t need?', category: 'React', keyConcepts: ['state', 'props', 'memo', 'key'],
    weak: ['It renders when something changes. You can use memo to stop it.', 'Too general. Name what changes, and say when memo is worth its cost.', [], ['List state, props and parent renders', 'Explain when memo does not help'], ['memo']],
    strong: ['A component renders when its state changes, when its parent renders, or when a context it reads changes. I measure with the profiler first. In a product list, moving the search text into its own component stopped 200 rows from rendering on every key press, so I did not need memo.', 'You measured first and chose the simplest fix. That is how a senior engineer answers.', ['Names every cause of a render', 'Measures before changing anything'], ['Say what a stable key does in the list'], ['state', 'memo']],
  },
  slowPage: {
    text: 'A page takes six seconds to load on a phone. How do you find out why, and what do you fix first?', category: 'Performance', keyConcepts: ['network', 'images', 'bundle', 'lazy'],
    weak: ['I would make the images smaller and use caching.', 'Reasonable fixes, but you skipped finding the cause.', ['Knows two common fixes'], ['Start with a measurement', 'Say how you would check that it worked'], ['images']],
    strong: ['I record a trace on a slowed-down phone profile and look at what blocks the first paint. Usually it is a large image or too much JavaScript. I fix the biggest one, then measure again. On a college project, resizing one banner and loading the charts later took the page from 5.8 to 2.1 seconds.', 'Measure, fix the biggest cause, measure again, with real numbers to prove it.', ['Works from evidence', 'Gives a measured result'], ['Mention how you would stop it from getting slow again'], ['network', 'images', 'lazy']],
  },
  conflict: {
    text: 'Tell me about a time you disagreed with a teammate. What did you do?', category: 'Behavioural', keyConcepts: ['situation', 'task', 'action', 'result'],
    weak: ['We had different ideas about the design, but in the end we agreed on one.', 'The story has no detail. We cannot tell what you did or how it ended.', [], ['Describe the situation in one sentence', 'Say what you did yourself'], ['situation']],
    strong: ['Two days before a hackathon deadline, my teammate wanted to rewrite our login. I asked what worried him, and we listed the risks together. We kept the old login, wrote three tests for it and finished on time. He later used the same list for his own project.', 'A clear story with your own actions and a real ending.', ['Listens before arguing', 'Ends with a result'], ['Add what you would do differently'], ['situation', 'action', 'result']],
  },
  project: {
    text: 'Describe a project you are proud of. What was hard about it?', category: 'Behavioural', keyConcepts: ['situation', 'task', 'action', 'result'],
    weak: ['I built an e-commerce site with React and Node. It was hard, but I learned a lot.', 'You listed tools instead of a problem. Say what was hard, and what you did about it.', ['Names the tools used'], ['Pick one hard problem', 'Give the result in numbers'], ['task']],
    strong: ['I built an attendance app for my department. The hard part was that people had no signal in the basement labs, so I saved check-ins on the phone and sent them later. It is used by 140 students, and we have not lost a check-in since.', 'One hard problem, one decision and a result people can picture.', ['Focuses on one problem', 'Shows real use'], ['Explain another solution you considered'], ['situation', 'task', 'result']],
  },
};

function answer([key, quality, score], retry) {
  const { text, category, keyConcepts, ...versions } = QUESTIONS[key];
  const version = (name, points) => {
    const [userAnswer, feedback, strengths, improvements, matched] = versions[name];
    return { userAnswer, timeSpent: name === 'weak' ? 48 : 96, evaluation: {
      ...marks(points), feedback, strengths, improvements, keywordsMatched: matched, keywordsMissed: keyConcepts.filter(word => !matched.includes(word)),
      sentiment: points >= 75 ? 'Good' : points >= 55 ? 'Average' : 'Needs Work', modelUsed: SOURCE,
    } };
  };
  return { questionText: text, category, keyConcepts, difficulty: 'Medium', skipped: false, ...version(quality, score), ...(retry && { retry: version('strong', retry) }) };
}

/** One finished round with example answers. Its summary is worked out like a real one. `picks` holds [question, 'weak' or 'strong', score]. */
export function finishedRound({ user, at, role = 'Frontend Engineer', picks, retry }) {
  const answers = picks.map((pick, i) => answer(pick, i === 0 ? retry : 0));
  const type = answers.every(a => a.category === 'Behavioural') ? 'Behavioural' : answers.some(a => a.category === 'Behavioural') ? 'Mixed' : 'Technical';
  return {
    user, role, difficulty: 'Medium', questionType: type, status: 'completed', answers, completedAt: at, createdAt: new Date(at - 12 * 60000), updatedAt: at,
  };
}
