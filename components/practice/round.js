import { skills } from '@/lib/student-progress';

export const MAX_ANSWER = 5000; // The answer route cuts anything longer.
export const SUGGESTED_SECONDS = 120;

export const defaultConfig = { role: 'Frontend Engineer', difficulty: 'Medium', count: 5, questionType: 'Mixed', answerMode: 'text' };

export const initialRound = {
  phase: 'checking', // checking → setup → starting → question ⇄ submitting → feedback → finishing → results
  config: defaultConfig,
  open: null, // an unfinished round found on the server
  sessionId: null,
  questions: [], // { text, category, difficulty, answer, evaluation }
  index: 0,
  skill: null,
  summary: null,
  error: '',
};

const nextUnanswered = questions => questions.findIndex(question => !question.evaluation);

/** Every change to a practice round goes through here, so two steps can never be active at once. */
export function roundReducer(state, action) {
  switch (action.type) {
    case 'checked':
      return { ...state, phase: 'setup', open: action.open || null };
    case 'configure':
      return { ...state, config: { ...state.config, ...action.config } };
    case 'starting':
      return { ...state, phase: 'starting', error: '' };
    case 'started':
      return { ...state, phase: 'question', open: null, sessionId: action.sessionId, questions: action.questions, index: 0, skill: action.skill || null, summary: null, error: '' };
    case 'start-failed':
      return { ...state, phase: 'setup', error: action.error || '' };
    case 'resume': {
      const { open } = state;
      const questions = open.questions.map(({ questionText, category, difficulty, answer, evaluation }) => ({ text: questionText, category, difficulty, answer, evaluation }));
      const next = nextUnanswered(questions);
      return {
        ...state, open: null, error: '', sessionId: open._id, questions,
        config: { ...state.config, role: open.role || state.config.role, difficulty: open.difficulty || state.config.difficulty },
        // Every question can be answered while the round itself was never finished.
        index: next === -1 ? questions.length - 1 : next,
        phase: next === -1 ? 'feedback' : 'question',
      };
    }
    case 'discarded':
      return { ...state, open: null, error: '' };
    case 'submitting':
      return state.phase === 'question' ? { ...state, phase: 'submitting', error: '' } : state;
    case 'evaluated':
      return {
        ...state, phase: 'feedback', error: '',
        questions: state.questions.map((question, i) => i === action.index ? { ...question, answer: action.answer, evaluation: action.evaluation } : question),
      };
    case 'submit-failed':
      return { ...state, phase: 'question', error: action.error };
    case 'next':
      return { ...state, phase: 'question', index: state.index + 1, error: '' };
    case 'finishing':
      return { ...state, phase: 'finishing', error: '' };
    case 'finished':
      return { ...state, phase: 'results', summary: action.summary, error: '' };
    case 'finish-failed':
      return { ...state, phase: state.questions[state.index].evaluation ? 'feedback' : 'question', error: action.error };
    case 'error':
      return { ...state, error: action.error };
    case 'reset':
      return { ...initialRound, phase: 'setup', config: state.config };
    default:
      return state;
  }
}

export const isEstimate = evaluation => evaluation?.modelUsed === 'rule-based-fallback';
export const wasSkipped = question => question.answer === '(Skipped)' || question.evaluation?.modelUsed === 'skipped';

/** Average of each skill over the questions that were really answered. */
export function skillAverages(questions) {
  const answered = questions.filter(question => question.evaluation && !wasSkipped(question));
  if (!answered.length) return [];
  return skills.map(({ key, name }) => ({
    key, name, score: Math.round(answered.reduce((sum, { evaluation }) => sum + (evaluation[key] || 0), 0) / answered.length),
  }));
}

// One unfinished answer is kept in the browser, so a refresh or a crash cannot lose it.
export const DRAFT_KEY = 'prepedge-practice-draft';

export function readDraft(sessionId, index) {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    return draft?.sessionId === sessionId && draft.index === index ? draft.text : '';
  } catch {
    return '';
  }
}

export function saveDraft(sessionId, index, text) {
  try {
    if (text) localStorage.setItem(DRAFT_KEY, JSON.stringify({ sessionId, index, text }));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Practice still works when storage is full or switched off.
  }
}

export function downloadReport({ questions, summary, config }) {
  const lines = [
    'PREPEDGE INTERVIEW REPORT',
    `Role: ${config.role}`,
    `Date: ${new Date().toLocaleDateString('en-IN')}`,
    `Score: ${summary.avgScore}/100${summary.grade ? `, grade ${summary.grade}` : ''}`,
    `Answered: ${summary.answeredQuestions} of ${questions.length}`,
  ];
  questions.forEach((question, i) => {
    const { evaluation } = question;
    lines.push('', `${i + 1}. ${question.text}`);
    if (!evaluation || wasSkipped(question)) return lines.push('Not answered');
    lines.push(`Your answer: ${question.answer}`, `Score: ${evaluation.score}/100${isEstimate(evaluation) ? ' (basic estimate, AI was unavailable)' : ''}`, `Feedback: ${evaluation.feedback || ''}`);
    if (evaluation.strengths?.length) lines.push(`What worked: ${evaluation.strengths.join('; ')}`);
    if (evaluation.improvements?.length) lines.push(`Try next: ${evaluation.improvements.join('; ')}`);
    if (evaluation.modelAnswerHint) lines.push(`Hint: ${evaluation.modelAnswerHint}`);
  });
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `PrepEdge ${config.role}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

const LIVE_WORDS_KEY = 'prepedge:live-words';

/** Live words are on until the student turns them off in this browser. */
export function liveWordsWanted() {
  try { return localStorage.getItem(LIVE_WORDS_KEY) !== 'off'; } catch { return false; }
}
export function saveLiveWordsWanted(wanted) {
  try { localStorage.setItem(LIVE_WORDS_KEY, wanted ? 'on' : 'off'); } catch { /* The choice still holds for this question. */ }
}
