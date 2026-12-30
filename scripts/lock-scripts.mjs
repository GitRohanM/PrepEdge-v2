/*
 * Runs by itself after `npm run build` ("postbuild"). It writes the fingerprints of a page's own inline scripts into
 * the page, and the browser refuses every other one. On Vercel this is too late: see lib/site/build-adapter.mjs.
 */
import policy from '../lib/site/content-security-policy.js';

console.log(`Locked the inline scripts of ${policy.lockPages('.next')} pages.`);
