/** @jest-environment node */
import { readFileSync } from 'fs';
import { contentPolicy, lockScripts } from '@/lib/site/content-security-policy';
import config from '../../next.config';

const policyOf = html => /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(html)[1];
const page = (...scripts) => `<!DOCTYPE html><html><head><meta charSet="utf-8"/><script src="/a.js" async=""></script></head><body><h1>Hi</h1>${scripts.map(text => `<script>${text}</script>`).join('')}<script id="_R_">last()</script></body></html>`;

test('every answer carries the policy', async () => {
  const [{ source, headers }] = await config.headers();
  expect(source).toBe('/:path*');
  expect(headers).toContainEqual({ key: 'Content-Security-Policy', value: contentPolicy() });
});

test('development may use eval, and the live site may not', () => {
  expect(contentPolicy(true)).toContain("'unsafe-eval'");
  expect(contentPolicy(false)).not.toMatch(/unsafe-eval|ws:|vercel|\*|false/);
  for (const rule of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'"]) expect(contentPolicy(false).split('; ')).toContain(rule);
});

test('the services a page talks to are allowed', () => {
  const rule = name => contentPolicy(false).split('; ').find(part => part.startsWith(name));
  const address = (file, pattern) => new URL(pattern.exec(readFileSync(file, 'utf8'))[1]);
  const deepgram = address('components/practice/live-words.js', /'(wss:[^']+)'/);
  const razorpay = address('lib/payments/load-razorpay.js', /'(https:[^']+checkout\.js)'/);
  expect(rule('connect-src')).toContain(`${deepgram.protocol}//${deepgram.host} `);
  expect(rule('script-src')).toContain(razorpay.origin);
  expect(policyOf(lockScripts(page()))).toContain(razorpay.origin);
  expect(rule('img-src')).toContain(address('lib/accounts/cloud-photos.js', /`(https:\/\/res[^$]+)/).origin);
});

test('only the inline scripts of the page itself get a fingerprint', () => {
  const locked = lockScripts(page('alert(1)', 'two()', 'two()'));
  const policy = policyOf(locked);
  expect(policy).toContain("'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='"); // of alert(1), as browsers report it
  expect(policy.match(/sha256-/g)).toHaveLength(3); // alert, two and last: not the file, and not twice
  expect(policy).not.toContain('unsafe');
  expect(locked.indexOf('charSet')).toBeLessThan(locked.indexOf('http-equiv'));
  expect(locked.indexOf('http-equiv')).toBeLessThan(locked.indexOf('<script'));
  expect(locked.replace(/<meta http-equiv[^>]*>/, '')).toBe(page('alert(1)', 'two()', 'two()')); // nothing else changes
});

test('line breaks count the way a browser reads them, and a second run changes nothing', () => {
  const locked = lockScripts(page('one()\r\ntwo()'));
  expect(policyOf(locked)).toBe(policyOf(lockScripts(page('one()\ntwo()'))));
  expect(lockScripts(locked)).toBe(locked);
  expect(() => lockScripts('<p>Not a page</p>')).toThrow('no <head>');
});
