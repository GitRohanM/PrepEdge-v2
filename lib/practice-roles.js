/** The jobs a student can choose in the practice room. */
export const PRACTICE_ROLES = ['Frontend Engineer', 'Backend Engineer', 'Full Stack Developer', 'Data Scientist', 'ML Engineer', 'DevOps Engineer', 'Android Developer', 'System Design'];

/** The jobs people can choose in a profile. The last two have no practice questions of their own yet. */
export const ROLES = [...PRACTICE_ROLES, 'Cloud Architect', 'Product Manager'];

// Older profiles, study plans, resumes and questions call some of these jobs by another name.
const OTHER_NAMES = { 'Frontend Developer': 'Frontend Engineer', 'AI/ML Engineer': 'ML Engineer' };

/** Today's name for a job. A role that isn't listed stays as it is. */
export const practiceRole = role => OTHER_NAMES[role] || role;

/** Every name the question bank may use for a job. */
export const roleNames = role => {
  const name = practiceRole(role);
  return [name, ...Object.keys(OTHER_NAMES).filter(other => OTHER_NAMES[other] === name)];
};
