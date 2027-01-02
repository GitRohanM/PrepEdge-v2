export const applicationStages = ['applied', 'reviewed', 'shortlisted', 'interviewed', 'hired', 'rejected'];
/** What the applicant reads. A rejection is said more kindly there. */
export const applicantStages = { applied: 'Applied', reviewed: 'Reviewed', shortlisted: 'Shortlisted', interviewed: 'Interviewed', hired: 'Hired', rejected: 'Not selected' };
export const milestones = ['applied', 'shortlisted', 'interviewed', 'hired'];

/**
 * How far an application got, as [{ stage, done }]; the last step that is done is where it stands now. A company can jump
 * over a stage, which then counts as done, and it can move somebody back. After a rejection only the steps before it are left.
 */
export function applicationSteps({ status, stagesReached = [] }) {
  const path = applicationStages.filter(stage => stage !== 'rejected');
  if (status !== 'rejected') return path.map((stage, i) => ({ stage, done: i <= path.indexOf(status) }));
  const furthest = Math.max(0, ...stagesReached.map(stage => path.indexOf(stage)));
  return [...path.slice(0, furthest + 1), 'rejected'].map(stage => ({ stage, done: true }));
}

export const jobTypes = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Remote'];
export const listingWindow = 15 * 86400000;

export function missingProfileFields(user) {
  const fields = [];
  if (!user.companyName?.trim()) fields.push('company name');
  if (!user.companyDescription?.trim()) fields.push('company description');
  return fields;
}

export function initials(name) {
  return name?.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase() || '?';
}

/**
 * The company's numbers (applicantSummary in lib/hiring/applicants.js) after it moved one applicant. A milestone counts once,
 * and it still counts after a rejection.
 */
export function afterMove(summary, { status: from, stagesReached = [] }, to) {
  const isNew = milestones.includes(to) && to !== 'applied' && from !== to && !stagesReached.includes(to);
  return {
    ...summary,
    stages: { ...summary.stages, [from]: summary.stages[from] - 1, [to]: summary.stages[to] + 1 },
    funnel: summary.funnel.map((count, index) => count + (isNew && milestones[index] === to ? 1 : 0)),
  };
}

export function listingState(job, now = Date.now()) {
  if (job.isDraft) return 'Draft';
  const posted = job.publishedAt || job.createdAt;
  return job.isActive && posted && new Date(posted).getTime() + listingWindow > now ? 'Active' : 'Closed';
}

export function listingAge(job, now = Date.now()) {
  const date = job.isDraft ? job.updatedAt || job.createdAt : job.publishedAt || job.createdAt;
  const days = Math.floor((now - new Date(date)) / 86400000);
  if (!date || !Number.isFinite(days) || days < 0) return '';
  const action = job.isDraft ? 'Saved' : 'Posted';
  return days === 0 ? action + ' today' : `${action} ${days} day${days === 1 ? '' : 's'} ago`;
}
