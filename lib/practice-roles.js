/** The jobs a student can choose in the practice room. */
export const PRACTICE_ROLES = ['Frontend Engineer', 'Backend Engineer', 'Full Stack Developer', 'Data Scientist', 'ML Engineer', 'DevOps Engineer', 'Android Developer', 'System Design'];

// Profiles, study plans and the question bank call some of these jobs by another name.
const OTHER_NAMES = { 'Frontend Developer': 'Frontend Engineer', 'AI/ML Engineer': 'ML Engineer' };

/** The practice room's name for a job. A role it does not list stays as it is. */
export const practiceRole = role => OTHER_NAMES[role] || role;

/** Every name the question bank may use for a job. */
export const roleNames = role => {
  const name = practiceRole(role);
  return [name, ...Object.keys(OTHER_NAMES).filter(other => OTHER_NAMES[other] === name)];
};
