export const applicationStages = ['applied', 'reviewed', 'shortlisted', 'interviewed', 'hired', 'rejected'];
/** What the applicant reads. A rejection is said more kindly there. */
export const applicantStages = { applied: 'Applied', reviewed: 'Reviewed', shortlisted: 'Shortlisted', interviewed: 'Interviewed', hired: 'Hired', rejected: 'Not selected' };
export const milestones = ['applied', 'shortlisted', 'interviewed', 'hired'];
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

// Count each application once per recorded milestone, even after a rejection.
// Legacy applications only have their current status and the original application.
export function funnelCounts(applications) {
  return milestones.map(stage => applications.filter(a =>
    stage === 'applied' || a.status === stage || a.stagesReached?.includes(stage)
  ).length);
}

export function visibleApplicants(apps, { stage = '', job = '', score = '', order = 'recent' }) {
  const rows = apps.filter(a => {
    if (stage && a.status !== stage) return false;
    if (job && a.job?._id !== job) return false;
    if (score === 'missing') return a.mockScore == null;
    if (score) return a.mockScore != null && a.mockScore >= Number(score);
    return true;
  });
  if (order !== 'recent') {
    rows.sort((a, b) => {
      if (a.mockScore == null) return b.mockScore == null ? 0 : 1;
      if (b.mockScore == null) return -1;
      return order === 'high' ? b.mockScore - a.mockScore : a.mockScore - b.mockScore;
    });
  }
  return rows;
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
