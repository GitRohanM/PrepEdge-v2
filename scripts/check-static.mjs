/*
 * Run this after `npm run build`. It checks that the public pages were built once for everybody, with their text in
 * them. The build itself says nothing when a page becomes slow (built again for each visitor) or empty (only a
 * loading sign, because something in it calls useSearchParams without AddressParams).
 */
import { existsSync, readFileSync } from 'node:fs';

const pages = ['index', 'pricing', 'login', 'signup', 'reset-password', 'forgot-password', 'contact', 'privacy', 'terms'];
const problems = pages.flatMap(page => {
  const file = `.next/server/app/${page}.html`;
  if (!existsSync(file)) return [`${page} is built again for each visitor. Look for cookies(), headers(), searchParams or "force-dynamic".`];
  return /<h1[\s>]/.test(readFileSync(file, 'utf8')) ? [] : [`${page} is empty until the JavaScript has loaded. Read the address with AddressParams.`];
});
for (const problem of problems) console.error(`::error title=Public pages::${problem}`);
if (problems.length) process.exit(1);
console.log(`All ${pages.length} public pages are ready before anybody asks.`);
