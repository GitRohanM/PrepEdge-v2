/*
 * Runs by itself after `npm run build` ("postbuild"). It writes the fingerprints of a page's own inline scripts into
 * the page, and the browser refuses every other one. On Vercel this is too late: see lib/build-adapter.mjs.
 */
import policy from '../lib/content-security-policy.js';

console.log(`Locked the inline scripts of ${policy.lockPages('.next')} pages.`);
