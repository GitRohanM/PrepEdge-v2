import mongoose from 'mongoose';
import { MIN_ANSWER } from './practice-answers';
import { Session } from './models';
import { skills } from './student-progress';

/**
 * Every finished round of one student, newest first, without the long texts. MongoDB
 * leaves out the questions and the feedback, and shortens each answer to the few characters
 * that wasAnswered needs, so a long history stays quick to load.
 */
export function finishedRounds(userId) {
  return Session.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(userId), status: 'completed' } },
    { $sort: { completedAt: -1 } },
    { $project: {
      role: 1, difficulty: 1, questionType: 1, completedAt: 1,
      'summary.avgScore': 1, 'summary.answeredQuestions': 1, 'summary.totalQuestions': 1, 'summary.passed': 1, 'summary.grade': 1,
      answers: { $map: { input: '$answers', as: 'answer', in: {
        category: '$$answer.category', skipped: '$$answer.skipped',
        userAnswer: { $substrCP: [{ $trim: { input: { $ifNull: ['$$answer.userAnswer', ''] } } }, 0, MIN_ANSWER] },
        evaluation: Object.fromEntries(['modelUsed', ...skills.map(({ key }) => key)].map(key => [key, '$$answer.evaluation.' + key])),
      } } },
    } },
  ]);
}
