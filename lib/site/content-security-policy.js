const { createHash } = require('crypto');
const { readdirSync, readFileSync, writeFileSync } = require('fs');

/*
 * Tells the browser which addresses a page may use, so that a script that sneaks in can do little. Two parts work
 * together, and the browser follows both:
 *   1. contentPolicy() is a header on every answer (next.config.js).
 *   2. lockPages() writes the fingerprint of each inline script into the page itself, after the build
 *      (scripts/lock-scripts.mjs, and on Vercel lib/site/build-adapter.mjs). An inline script without one doesn't run. The usual way, a new code for every
 *      visit, would need a page made for each visitor.
 * A new outside service needs its address here. The browser's console says what was blocked.
 */
const RAZORPAY = 'https://checkout.razorpay.com';

const contentPolicy = (dev = process.env.NODE_ENV === 'development') => Object.entries({
  'default-src': ["'self'"],
  // The fingerprints can't be in the header, because it is the same for every page. Only in development, React needs
  // eval, and Vercel's statistics come from another address.
  'script-src': ["'self'", "'unsafe-inline'", RAZORPAY, dev && "'unsafe-eval' https://va.vercel-scripts.com"],
  'style-src': ["'self'", "'unsafe-inline'"], // animations and charts set styles directly
  'img-src': ["'self'", 'data:', 'https://res.cloudinary.com'],
  'media-src': ["'self'", 'blob:'], // a student's own recording, played in the page that made it
  'connect-src': ["'self'", 'wss://api.eu.deepgram.com', RAZORPAY, 'https://api.razorpay.com', 'https://lumberjack.razorpay.com', dev && 'ws:'],
  'frame-src': [RAZORPAY, 'https://api.razorpay.com'],
  'form-action': ["'self'", 'https://api.razorpay.com'], // some banks open in the same window
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'frame-ancestors': ["'none'"],
}).map(([name, sources]) => [name, ...sources.filter(Boolean)].join(' ')).join('; ');

const META = /<meta http-equiv="Content-Security-Policy"[^>]*>/g;
const INLINE = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;

// A browser reads every line break as \n before it takes the fingerprint.
const fingerprint = script => `'sha256-${createHash('sha256').update(script.replace(/\r\n?/g, '\n')).digest('base64')}'`;

/** The same page, with a policy in it that allows only the inline scripts it has now. It can run on its own result. */
function lockScripts(html) {
  const page = html.replace(META, '');
  const known = [...new Set([...page.matchAll(INLINE)].map(([, script]) => fingerprint(script)))];
  // At the start of <head>, because it only counts for what comes after it. Only the character set has to be earlier.
  const locked = page.replace(/<head[^>]*>(<meta charset=[^>]*>)?/i, start => `${start}<meta http-equiv="Content-Security-Policy" content="script-src 'self' ${[RAZORPAY, ...known].join(' ')}">`);
  if (locked === page) throw new Error('The page has no <head>');
  return locked;
}

/** Locks every page of a build, and returns how many there are. */
function lockPages(build) {
  const folder = build + '/server';
  const pages = readdirSync(folder, { recursive: true }).map(String).filter(name => name.endsWith('.html'));
  if (!pages.length) throw new Error('The build has no pages. Has Next.js moved them?');
  for (const page of pages) writeFileSync(`${folder}/${page}`, lockScripts(readFileSync(`${folder}/${page}`, 'utf8')));
  return pages.length;
}

module.exports = { contentPolicy, lockPages, lockScripts };
