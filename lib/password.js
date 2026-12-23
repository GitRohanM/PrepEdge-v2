// The one set of password rules, for signing up, resetting and logging in.
// bcrypt reads only the first 72 bytes, so the end of a longer password would never be checked.
const MAX_BYTES = 72;
/** Older accounts may have a longer password. It must still open them. */
export const MAX_LOGIN_PASSWORD = 128;

// An accented letter takes 2 bytes and an emoji 4. A stray half of an emoji counts as 3.
const bytes = text => [...text].reduce((sum, letter) => {
  const code = letter.codePointAt(0);
  return sum + (code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4);
}, 0);
const tooLong = password => bytes(password) > MAX_BYTES;

export const PASSWORD_RULES = [
  { key: 'length',    label: `8 to ${MAX_BYTES} characters`,         test: p => p.length >= 8 && !tooLong(p) },
  { key: 'uppercase', label: 'One uppercase letter (A-Z)',           test: p => /[A-Z]/.test(p) },
  { key: 'lowercase', label: 'One lowercase letter (a-z)',           test: p => /[a-z]/.test(p) },
  { key: 'number',    label: 'One number (0-9)',                     test: p => /[0-9]/.test(p) },
  { key: 'special',   label: 'One special character (!@#$%^&*…)',    test: p => /[^A-Za-z0-9]/.test(p) },
];

/** What is wrong with a new password, or null. */
export const passwordProblem = password => {
  if (tooLong(password) && password.length <= MAX_BYTES) return 'This password is too long. Accented letters and emoji take the space of 2 to 4 characters.';
  const failed = PASSWORD_RULES.find(rule => !rule.test(password));
  return failed ? `Password requirement not met: ${failed.label}` : null;
};
