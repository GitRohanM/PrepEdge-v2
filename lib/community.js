export const postTopics = [
  'General', 'Interview Experiences', 'Tips & Tricks', 'Questions', 'Job Opportunities', 'Success Stories',
  'Resources', 'Behavioural', 'Frontend', 'Backend', 'System Design', 'Off Topic',
];

export const withAuthors = [
  { path: 'author', select: 'name accountType currentCompany' },
  { path: 'replies.author', select: 'name accountType currentCompany' },
];

/** Tells the reader what is theirs and whether they voted, without revealing who else did. */
export function postFor(post, userId) {
  const { upvotedBy = [], ...rest } = post.toObject ? post.toObject() : post;
  const is = id => String(id) === String(userId);
  const mine = row => is(row.author?._id || row.author);
  return { ...rest, mine: mine(rest), voted: upvotedBy.some(is), replies: (rest.replies || []).map(reply => ({ ...reply, mine: mine(reply) })) };
}
