import mongoose from 'mongoose';
import { aiRequestsToday } from '../ai/ai-allowance';
import { logError } from '../logger';
import { ServiceState } from '../models';

/*
 * Notices when the AI or a page stops working, so that somebody can be told before the next visitor finds out.
 * /api/health and Admin, Settings show it, and .github/workflows/live-check.yml reads it every few hours.
 */
export const CHAT_MODEL = process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b';
export const SPEECH_MODEL = 'whisper-large-v3';
// Groq's own library reads the same setting. The browser test points it at a stand-in.
export const GROQ_URL = process.env.GROQ_BASE_URL?.trim() || 'https://api.groq.com';

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const RECENT = 6 * HOUR;       // an older failure says nothing about now
const RECENT_CRASH = 4 * HOUR; // a little more than the time between two live checks, so each crash is told once or twice
const IN_A_ROW = 3;            // one request can fail by chance, and LangChain sends it again by itself

const REASONS = {
  missing: 'GROQ_API_KEY is missing',
  key: 'Groq refused the API key',
  model: 'Groq doesn’t offer the model any more',
  limit: 'the limit at Groq is reached',
  down: 'Groq has a problem',
  unreachable: 'Groq didn’t answer in time',
};
// Groq's own message can name our account, so only the kind of problem is saved.
const kindOf = status => ({ 401: 'key', 403: 'key', 404: 'model', 429: 'limit' })[status] || (status >= 500 ? 'down' : null);

/** Saves how one use of a service went. It never throws, because watching must not break what it watches. */
export async function noteUse(service, problem = null) {
  if (mongoose.connection.readyState !== 1) return;
  const now = new Date();
  try {
    await ServiceState.updateOne({ _id: service },
      problem ? { $set: { failedAt: now, problem }, $inc: { failures: 1 } } : { $set: { okAt: now, failures: 0 } }, { upsert: true });
  } catch (err) {
    if (err.code !== 11000) logError('health.note_failed', { service, message: err.message }); // 11000: two first uses at once
  }
}

/** A fetch() for Groq that also saves how it went. A request that Groq finds wrong, such as a broken recording, says nothing. */
export const watchedFetch = service => async (url, options) => {
  let response;
  try {
    response = await fetch(url, options);
  } catch (err) {
    await noteUse(service, 'unreachable');
    throw err;
  }
  const problem = kindOf(response.status);
  if (response.ok || problem) await noteUse(service, problem);
  return response;
};

/** Asks Groq for its list of models. That costs none of our requests, and shows whether the key and both models still work. */
async function askGroq() {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) return 'missing';
  try {
    const response = await fetch(GROQ_URL + '/openai/v1/models', { headers: { Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) return kindOf(response.status) || 'down';
    const offered = new Set((await response.json()).data.map(model => model.id));
    return offered.has(CHAT_MODEL) && offered.has(SPEECH_MODEL) ? null : 'model';
  } catch {
    return 'unreachable';
  }
}

/** The result of askGroq, at most an hour old. While something is wrong it asks every minute, so a repair shows quickly. */
async function groqAccess(now) {
  const row = { _id: 'groq' };
  try {
    // Whoever changes the row asks. Everybody else meets a fresh `checkedAt` and reads what was found.
    await ServiceState.updateOne({ ...row, $or: [{ checkedAt: null }, { checkedAt: { $lte: new Date(now - HOUR) } }] }, { $set: { checkedAt: now } }, { upsert: true });
  } catch (err) {
    if (err.code !== 11000) throw err;
    return (await ServiceState.findById(row._id).lean())?.problem || null;
  }
  const problem = await askGroq();
  await ServiceState.updateOne(row, { $set: { problem, ...(problem && { checkedAt: new Date(now - HOUR + MINUTE) }) } });
  return problem;
}

const within = (date, time, now) => Boolean(date) && now - date < time;

/** What works right now: [{ id, name, problem, okAt, failedAt }]. `problem` is a sentence, or null. Nothing in it is secret. */
export async function serviceHealth(now = new Date()) {
  const [access, today, rows] = await Promise.all([
    groqAccess(now), aiRequestsToday(), ServiceState.find({ _id: { $in: ['ai', 'speech', 'pages'] } }).lean(),
  ]);
  const state = id => rows.find(row => row._id === id) || {};
  const groq = (id, name) => {
    const { okAt = null, failedAt = null, failures = 0, problem } = state(id);
    const reason = access || (failures >= IN_A_ROW && within(failedAt, RECENT, now) ? problem : null);
    return { id, name, problem: reason && `${name} doesn’t work: ${REASONS[reason]}.`, okAt, failedAt };
  };
  const ai = groq('ai', 'The AI');
  if (!ai.problem && today.used >= today.limit) ai.problem = `All ${today.limit} AI requests for today are used. New ones come at midnight UTC.`;
  const { failedAt = null } = state('pages');
  return [
    ai, groq('speech', 'Turning voice into text'),
    { id: 'pages', name: 'Pages', problem: within(failedAt, RECENT_CRASH, now) ? 'A page crashed in somebody’s browser. Look for browser.page_crashed in Vercel’s logs.' : null, okAt: null, failedAt },
  ];
}
