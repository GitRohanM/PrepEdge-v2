/*
 * Sits between the examiner and Groq. It passes requests on unchanged, counts them, and lets none through once it has
 * stopped. The free plan is shared with the live site and the demo, so the bench must not use up what they need.
 */
export const MOST_REQUESTS = 25; // one full run needs all of them
const LEAVE = 15;                // requests that stay for visitors today
const SHORTEST = 20_000, LONGEST = 65_000; // milliseconds between two answers

const STOPS = { 401: 'Groq refused the API key', 403: 'Groq refused the API key', 404: 'Groq doesn’t offer this model', 429: 'the limit at Groq is reached. Try again later' };

/** Turns Groq's "2m59.56s" or "850ms" into milliseconds. */
export const readDuration = text => [...String(text ?? '').matchAll(/([\d.]+)(ms|s|m|h)/g)]
  .reduce((sum, [, number, unit]) => sum + number * { ms: 1, s: 1000, m: 60_000, h: 3_600_000 }[unit], 0);

// LangChain repeats a request after a 429. It gets this answer instead of a second real one, and gives up.
const refused = () => Response.json({ error: { message: 'The bench has stopped.' } }, { status: 429 });

export function makeMeter(send, { most = MOST_REQUESTS, leave = LEAVE } = {}) {
  const meter = { requests: 0, unusable: 0, tokens: 0, stopped: null, pause: SHORTEST };
  meter.fetch = async (url, options) => {
    if (!meter.stopped && meter.requests >= most) meter.stopped = `${most} requests are the most for one run`;
    if (meter.stopped) return refused();
    meter.requests++;
    const response = await send(url, options);
    if (!response.ok) meter.unusable++; // such as marks in the wrong format, which the app repairs or asks for again
    if (STOPS[response.status]) {
      meter.stopped = STOPS[response.status];
      return response.status === 429 ? refused() : response;
    }
    // Waiting until the allowance per minute is full again leaves room for a visitor.
    meter.pause = Math.min(LONGEST, Math.max(SHORTEST, readDuration(response.headers.get('x-ratelimit-reset-tokens')) + 1000));
    const left = response.headers.get('x-ratelimit-remaining-requests');
    if (left !== null && Number(left) <= leave) meter.stopped = `only ${left} AI requests are left today, and visitors need them`;
    if (response.ok) meter.tokens += (await response.clone().json().catch(() => null))?.usage?.total_tokens || 0;
    return response;
  };
  return meter;
}
