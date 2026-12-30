/*
 * Opens the live sites like a visitor and says what is broken. It exits with 1 then, so GitHub sends an email.
 * .github/workflows/live-check.yml runs it every few hours. By hand:
 *   node scripts/check-live.mjs https://prepedge-v2.vercel.app https://prepedge-demo.vercel.app
 */
import { checkSite } from '../lib/site/live-check.js';

const sites = process.argv.slice(2).map(site => site.replace(/\/+$/, ''));
if (!sites.length) throw new Error('Name at least one site, such as https://prepedge-demo.vercel.app');
const results = await Promise.all(sites.map(async site => [site, await checkSite(site)]));
for (const [site, problems] of results) {
  if (!problems.length) console.log(`${site} works.`);
  // GitHub shows a line that starts like this at the top of the run.
  for (const problem of problems) console.log(`::error title=${site.replace('https://', '')}::${problem.replace(/[\r\n]+/g, ' ')}`);
}
if (results.some(([, problems]) => problems.length)) process.exitCode = 1;
