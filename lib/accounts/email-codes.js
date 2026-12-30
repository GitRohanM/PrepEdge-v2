import { createHash, randomBytes } from 'crypto';

/** What the database keeps of a code. The code itself is long and random, so one fast hash is enough. */
export const hashOfCode = code => createHash('sha256').update(String(code)).digest('hex');

/** A code for a link in an email. Only the email holds the code, so reading the database is not enough to use it. */
export function newEmailCode() {
  const code = randomBytes(32).toString('hex');
  return { code, hash: hashOfCode(code) };
}
