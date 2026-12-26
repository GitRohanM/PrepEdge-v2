import { SKIPPED, isEstimate, isUnscored } from '@/lib/practice-answers';
import { skills } from '@/lib/student-progress';

export { isEstimate, isUnscored };

export const MAX_ANSWER = 5000; // The answer route cuts anything longer.
export const SUGGESTED_SECONDS = 120;

export const defaultConfig = { role: 'Frontend Engineer', difficulty: 'Medium', count: 5, questionType: 'Mixed', answerMode: 'text' };

export const initialRound = {
  phase: 'checking', // checking → setup → starting → question ⇄ submitting → feedback or compare → finishing → results
  retrying: false, // answering a question again; the first answer stays
  config: defaultConfig,
  open: null, // an unfinished round found on the server
  sessionId: null,
  questions: [], // { text, category, difficulty, answer, evaluation, retry: { answer, evaluation } }
  index: 0,
  skill: null,
  summary: null,
  scoring: null, // the saved answer that is being sent to the AI again
  aiLeft: null, // AI requests left for today, once the server has said so
  error: '',
  limited: false, // the error is about the plan, so it comes with a link to the plans
};

// Where a question that already has feedback belongs.
const reviewPhase = question => question.retry ? 'compare' : 'feedback';
const nextUnanswered = questions => questions.findIndex(question => !question.evaluation);

const asked = ({ questionText, category, difficulty, answer, evaluation, retry }) => ({ text: questionText, category, difficulty, answer, evaluation, retry });

/** Every change to a practice round goes through here, so two steps can never be active at once. */
export function roundReducer(state, action) {
  switch (action.type) {
    case 'checked':
      return { ...state, phase: 'setup', open: action.open || null };
    case 'configure':
      return { ...state, config: { ...state.config, ...action.config } };
    case 'starting':
      return { ...state, phase: 'starting', error: '', limited: false };
    case 'started':
      return { ...state, phase: 'question', open: null, sessionId: action.sessionId, questions: action.questions, index: 0, skill: action.skill || null, summary: null, error: '' };
    case 'start-failed':
      return { ...state, phase: 'setup', error: action.error || '', limited: Boolean(action.limited) };
    case 'resume': {
      const { open } = state;
      const questions = open.questions.map(asked);
      const next = nextUnanswered(questions);
      const retrying = Boolean(questions[action.retry]?.evaluation); // a second try was cut short
      return {
        ...state, open: null, error: '', sessionId: open._id, questions,
        config: { ...state.config, role: open.role || state.config.role, difficulty: open.difficulty || state.config.difficulty },
        // Every question can be answered while the round itself was never finished.
        retrying,
        index: retrying ? action.retry : next === -1 ? questions.length - 1 : next,
        phase: next === -1 && !retrying ? reviewPhase(questions.at(-1)) : 'question',
      };
    }
    case 'opened': { // a finished round, for comparison or an unfinished retry
      const { session, index } = action;
      const questions = session.answers.map(({ userAnswer, retry, ...answer }) => asked({ ...answer, answer: userAnswer, retry: retry && { answer: retry.userAnswer, evaluation: retry.evaluation } }));
      return {
        ...state, phase: 'compare', open: null, error: '', sessionId: session._id, questions, index, summary: session.summary,
        config: { ...state.config, role: session.role, difficulty: session.difficulty },
      };
    }
    case 'discarded':
      return { ...state, open: null, error: '' };
    case 'submitting':
      return state.phase === 'question' ? { ...state, phase: 'submitting', error: '' } : state;
    case 'evaluated': {
      const { answer, evaluation, aiLeft = null, notice = '' } = action;
      return {
        ...state, aiLeft, phase: state.retrying ? 'compare' : 'feedback', retrying: false, error: notice,
        questions: state.questions.map((question, i) => i !== action.index ? question
          : state.retrying ? { ...question, retry: { answer, evaluation } } : { ...question, answer, evaluation }),
      };
    }
    case 'scoring':
      return { ...state, scoring: action.index, error: '' };
    case 'scored':
      return {
        ...state, scoring: null, aiLeft: action.aiLeft ?? null, summary: state.summary && (action.summary || state.summary),
        questions: state.questions.map((question, i) => i === action.index ? { ...question, evaluation: action.evaluation } : question),
      };
    case 'scoring-failed':
      return { ...state, scoring: null, error: action.error };
    case 'retry':
      return { ...state, phase: 'question', index: action.index ?? state.index, retrying: true, error: '' };
    case 'compare':
      return { ...state, phase: 'compare', index: action.index, error: '' };
    case 'review': // leave a second try, or the comparison
      return { ...state, phase: state.summary ? 'results' : reviewPhase(state.questions[state.index]), retrying: false, error: '' };
    case 'submit-failed':
      return { ...state, phase: 'question', error: action.error };
    case 'next':
      return { ...state, phase: 'question', index: state.index + 1, error: '' };
    case 'finishing':
      return { ...state, phase: 'finishing', error: '' };
    case 'finished':
      return { ...state, phase: 'results', summary: action.summary, error: '' };
    case 'finish-failed':
      return { ...state, phase: state.questions[state.index].evaluation ? reviewPhase(state.questions[state.index]) : 'question', error: action.error };
    case 'error':
      return { ...state, error: action.error };
    case 'reset':
      return { ...initialRound, phase: 'setup', config: state.config };
    default:
      return state;
  }
}

export const wasSkipped = question => question.answer === SKIPPED || question.evaluation?.modelUsed === 'skipped';

const hasScore = question => Boolean(question.evaluation) && !wasSkipped(question) && !isUnscored(question.evaluation);

/** Average of each skill over the answers that have a score. */
export function skillAverages(questions) {
  const answered = questions.filter(hasScore);
  if (!answered.length) return [];
  return skills.map(({ key, name }) => ({
    key, name, score: Math.round(answered.reduce((sum, { evaluation }) => sum + (evaluation[key] || 0), 0) / answered.length),
  }));
}

/** What changed between the two tries. An AI score and a basic estimate use different rules, so they are not compared. */
export function compareAttempts({ evaluation, retry }) {
  const had = new Set((evaluation.keywordsMatched || []).map(word => word.toLowerCase()));
  return {
    fair: !isEstimate(evaluation) && !isEstimate(retry.evaluation),
    change: retry.evaluation.score - evaluation.score,
    skills: skills.map(({ key, name }) => ({ key, name, before: evaluation[key] || 0, after: retry.evaluation[key] || 0 })),
    added: (retry.evaluation.keywordsMatched || []).filter(word => !had.has(word.toLowerCase())),
  };
}

// One unfinished answer is kept in the browser, so a refresh or a crash cannot lose it.
export const DRAFT_KEY = 'prepedge-practice-draft';

export const retryDraft = index => 'retry-' + index;

/** The question whose second try was cut short, if there is one. */
export function draftedRetry() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (typeof draft?.sessionId === 'string' && typeof draft.text === 'string' && draft.text && /^retry-\d+$/.test(draft.index)) {
      return { sessionId: draft.sessionId, index: Number(draft.index.slice(6)) };
    }
  } catch {
    return undefined;
  }
}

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
    if (text) {
      const draft = JSON.stringify({ sessionId, index, text });
      localStorage.setItem(DRAFT_KEY, draft);
      return localStorage.getItem(DRAFT_KEY) === draft;
    }
    localStorage.removeItem(DRAFT_KEY);
    return true;
  } catch {
    return false;
  }
}

export function downloadReport({ questions, summary, config }) {
  const lines = [
    'PREPEDGE INTERVIEW REPORT',
    `Role: ${config.role}`,
    `Date: ${new Date().toLocaleDateString('en-IN')}`,
    summary.avgScore === null ? 'Score: not scored yet' : `Score: ${summary.avgScore}/100${summary.grade ? `, grade ${summary.grade}` : ''}`,
    `Answered: ${summary.answeredQuestions} of ${questions.length}`,
  ];
  questions.forEach((question, i) => {
    const { evaluation } = question;
    lines.push('', `${i + 1}. ${question.text}`);
    if (!evaluation || wasSkipped(question)) return lines.push('Not answered');
    if (isUnscored(evaluation)) return lines.push(`Your answer: ${question.answer}`, 'Not scored yet, because the AI was unavailable');
    lines.push(`Your answer: ${question.answer}`, `Score: ${evaluation.score}/100${isEstimate(evaluation) ? ' (basic estimate, AI was unavailable)' : ''}`, `Feedback: ${evaluation.feedback || ''}`);
    if (evaluation.strengths?.length) lines.push(`What worked: ${evaluation.strengths.join('; ')}`);
    if (evaluation.improvements?.length) lines.push(`Try next: ${evaluation.improvements.join('; ')}`);
    if (evaluation.modelAnswerHint) lines.push(`Hint: ${evaluation.modelAnswerHint}`);
    if (question.retry) lines.push(`Second try: ${question.retry.answer}`, `Second score: ${question.retry.evaluation.score}/100${isEstimate(question.retry.evaluation) ? ' (basic estimate, AI was unavailable)' : ''}, for practice only`);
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
