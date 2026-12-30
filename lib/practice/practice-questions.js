import { builtInBehavioural, STORY } from './built-in-questions';
import { logWarn } from '../logger';
import { Question, Session } from '../models';
import { roleNames } from './practice-roles';
import { freshFirst, shuffled, uniqueQuestions } from './unique-questions';
import { generateQuestions } from '@/services/langchain';

// How the question bank names this kind. Every other name there is a technical topic, such as "React".
const BEHAVIOURAL = /^\s*behaviou?ral\s*$/i;

/** The admin's questions that suit a round, in a random order. A big bank is sampled, so none of it is left out for good. */
const bankQuestions = (role, difficulty, type) => Question.aggregate([
  { $match: {
    role: { $in: roleNames(role) }, isActive: true, ...(difficulty !== 'Mixed' && { difficulty }),
    ...(type === 'Behavioural' && { category: BEHAVIOURAL }),
    // An older question can be labelled "Mixed", which doesn't say what it is. Only a mixed round takes those.
    ...(type === 'Technical' && { category: { $nin: [BEHAVIOURAL, 'Mixed'] } }),
  } },
  { $sample: { size: 200 } },
  { $project: { text: 1, category: 1, difficulty: 1, keyConcepts: 1 } },
]);

/** What this student was asked in the last rounds, the latest first. */
async function questionsSeen(userId) {
  const rounds = await Session.find({ user: userId }).sort({ createdAt: -1 }).limit(20).select('answers.questionText').lean();
  return rounds.flatMap(round => round.answers.map(answer => answer.questionText));
}

/**
 * Finds the questions for one round. Behavioural ones only come from people: the admin's bank, then the built-in
 * list. Technical ones come from the bank, then the AI, then the built-in list. A mixed round has places for both,
 * and an empty place is never given to the other kind. New questions go first, and repeats only fill what is left.
 * `ready` is the longest round of this type that is possible right now. `mayAskAI` is asked only when the bank is short.
 */
export async function questionsForRound({ userId, role, difficulty, type, count, mayAskAI = async () => true }) {
  const stories = type === 'Behavioural' ? count : type === 'Technical' ? 0 : Math.floor(count / 2);
  const topics = count - stories;
  const [bank, seen] = await Promise.all([bankQuestions(role, difficulty, type), questionsSeen(userId)]);

  const ownStories = bank.filter(({ category }) => BEHAVIOURAL.test(category))
    .map(question => ({ ...question, keyConcepts: question.keyConcepts?.length ? question.keyConcepts : STORY }));
  const behavioural = freshFirst(uniqueQuestions([...ownStories, ...shuffled(builtInBehavioural(difficulty))]), seen).slice(0, stories);
  const repeated = behavioural.length - uniqueQuestions(behavioural, seen).length;
  if (repeated) logWarn('practice.behavioural_bank_short', { role, difficulty, asked: stories, repeated });

  const ownTopics = uniqueQuestions(bank.filter(({ category }) => !BEHAVIOURAL.test(category)));
  const technical = uniqueQuestions(ownTopics, seen).slice(0, topics);
  const texts = () => technical.map(({ text }) => text);
  if (technical.length < topics) technical.push(...await generateQuestions(role, difficulty, topics - technical.length, texts(), seen, await mayAskAI()));
  if (technical.length < topics) technical.push(...freshFirst(uniqueQuestions(ownTopics, texts()), seen).slice(0, topics - technical.length));

  return {
    questions: shuffled([...technical, ...behavioural]),
    ready: type === 'Mixed' ? Math.min(2 * technical.length, 2 * behavioural.length + 1) : technical.length + behavioural.length,
  };
}
