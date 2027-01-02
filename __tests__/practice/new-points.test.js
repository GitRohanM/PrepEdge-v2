import { markNewPoints } from '@/lib/practice/new-points';
import { finishedRound } from '@/lib/demo/rounds';
import { compareAttempts } from '@/components/practice/round';

const marked = (...args) => markNewPoints(...args).filter(({ isNew }) => isNew).map(({ text }) => text.trim());

test('the sample comparison marks the sentences about the new points', () => {
  const [{ userAnswer, evaluation, retry }] = finishedRound({ at: new Date(), picks: [['slowPage', 'weak', 53]], retry: 85 }).answers;
  const { added } = compareAttempts({ evaluation, retry });
  expect(added).toHaveLength(2);
  expect(marked(retry.userAnswer, userAnswer, added)).toEqual([
    'I record a trace on a simulated slow phone to see what blocks the first paint.',
    'On the same phone profile, load time fell from 5.8 to 2.1 seconds.',
  ]);
});

test('no word of the answer is lost', () => {
  for (const text of ['', 'No end', 'One. Two!\n\nThree?  Four… 5.8 and e.g. this', '...', ' Starts late.\nNext line']) {
    expect(markNewPoints(text, '', ['two', 'next']).map(part => part.text).join('')).toBe(text);
  }
});

test('other forms of a word count, but not words from the first answer', () => {
  expect(marked('It was slow. I measured it twice.', 'It was slow.', ['measuring'])).toEqual(['I measured it twice.']);
  expect(marked('The index helped. I was happy.', 'I added an index.', ['index'])).toEqual([]);
});

test('a point that the answer says in other words marks nothing', () => {
  expect(marked('We argued. Then we agreed.', '', ['situation', 'explaining the trade-off'])).toEqual([]);
  expect(marked('Only one sentence about an index', '', ['index'])).toEqual([]);
});
