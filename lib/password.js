// The one set of password rules, for signing up, resetting and logging in.
export const MAX_PASSWORD = 128;

export const PASSWORD_RULES = [
  { key: 'length',    label: `8 to ${MAX_PASSWORD} characters`,      test: p => p.length >= 8 && p.length <= MAX_PASSWORD },
  { key: 'uppercase', label: 'One uppercase letter (A-Z)',           test: p => /[A-Z]/.test(p) },
  { key: 'lowercase', label: 'One lowercase letter (a-z)',           test: p => /[a-z]/.test(p) },
  { key: 'number',    label: 'One number (0-9)',                     test: p => /[0-9]/.test(p) },
  { key: 'special',   label: 'One special character (!@#$%^&*…)',    test: p => /[^A-Za-z0-9]/.test(p) },
];

/** What is wrong with a new password, or null. */
export const passwordProblem = password => {
  const failed = PASSWORD_RULES.find(rule => !rule.test(password));
  return failed ? `Password requirement not met: ${failed.label}` : null;
};
