/*
 * Run this after `npm run build`. It checks that the public pages were built once for everybody, with their text in
 * them. The build itself says nothing when a page becomes slow (built again for each visitor) or empty (only a
 * loading sign, because something in it calls useSearchParams without AddressParams). It also checks that their inline
 * scripts are locked (scripts/lock-scripts.mjs).
 */
import { existsSync, readFileSync } from 'node:fs';
import policy from '../lib/site/content-security-policy.js';

const pages = ['index', 'pricing', 'login', 'signup', 'reset-password', 'forgot-password', 'contact', 'privacy', 'terms'];
const problems = pages.flatMap(page => {
  const file = `.next/server/app/${page}.html`;
  if (!existsSync(file)) return [`${page} is built again for each visitor. Look for cookies(), headers(), searchParams or "force-dynamic".`];
  const html = readFileSync(file, 'utf8');
  if (policy.lockScripts(html) !== html) return [`${page} has inline scripts that aren’t locked. Did scripts/lock-scripts.mjs run?`];
  return /<h1[\s>]/.test(html) ? [] : [`${page} is empty until the JavaScript has loaded. Read the address with AddressParams.`];
});
for (const problem of problems) console.error(`::error title=Public pages::${problem}`);
if (problems.length) process.exit(1);
console.log(`All ${pages.length} public pages are ready before anybody asks.`);
