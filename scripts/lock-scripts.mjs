/*
 * Runs by itself after `npm run build` ("postbuild"). It writes the fingerprints of a page's own inline scripts into
 * the page, and the browser refuses every other one. See lib/content-security-policy.js.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import policy from '../lib/content-security-policy.js';

let count = 0;
for (const folder of ['.next/server/app', '.next/server/pages']) {
  for (const file of readdirSync(folder, { recursive: true }).filter(name => name.endsWith('.html'))) {
    writeFileSync(`${folder}/${file}`, policy.lockScripts(readFileSync(`${folder}/${file}`, 'utf8')));
    count++;
  }
}
if (!count) throw new Error('The build has no pages. Has Next.js moved them?');
console.log(`Locked the inline scripts of ${count} pages.`);
