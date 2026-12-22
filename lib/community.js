export const postTopics = [
  'General', 'Interview Experiences', 'Tips & Tricks', 'Questions', 'Job Opportunities', 'Success Stories',
  'Resources', 'Behavioural', 'Frontend', 'Backend', 'System Design', 'Off Topic',
];

export const withAuthors = [
  { path: 'author', select: 'name accountType currentCompany' },
  { path: 'replies.author', select: 'name accountType currentCompany' },
];

/** Tells the reader whether they voted, without revealing who else did. */
export function postFor(post, userId) {
  const { upvotedBy = [], ...rest } = post.toObject ? post.toObject() : post;
  return { ...rest, voted: upvotedBy.some(id => String(id) === String(userId)) };
}
