import { randomUUID } from 'crypto';
import mongoose from 'mongoose';
import { logNotice } from '../logger';
import * as models from '../models';
import { DEMO } from './mode';
import { demoStudent } from './student';
import { OWNER, VISIT_MS } from './visits';
import { demoWorld, SHARED_ACCOUNTS } from './world';

const RENEW_AFTER = 6 * 3600000; // keeps jobs open and sessions ahead
export const TURN_MS = 90000;    // longer than Vercel lets a request here run (vercel.json), so a stopped one frees its turn
const WAIT_MS = 10000;
const STATE = { _id: 'demo' };
const { DemoState } = models;

/** Renewing the data deletes everything that isn't part of it, so this must never run on real people's data. */
export function assertDemoDatabase() {
  if (!DEMO || !/_demo$/.test(mongoose.connection.name || '')) {
    throw new Error('Demo data only goes into a demo site whose database name ends in _demo');
  }
}

// The same rules as real records: checked and filled in by the models, then saved with their own dates.
async function records(name, rows) {
  return Promise.all(rows.map(async row => {
    const record = new models[name](row);
    record.computeSummary?.();
    await record.validate();
    return record.toObject({ depopulate: true });
  }));
}

/**
 * Removes the visits that have ended. MongoDB does that by itself too (visits.js). This also finds rows without an
 * end of their own: visitors from before that rule, and anything whose owner is already gone.
 */
async function forgetVisits(now) {
  const ended = { demoExpiresAt: { $lte: now } };
  const remove = async (name, others) => (await models[name].deleteMany({ $or: [ended, { demoExpiresAt: null, ...others }] })).deletedCount;
  const removed = { User: await remove('User', { provider: 'demo-visitor' }) };
  const people = await models.User.distinct('_id');
  for (const [name, owner] of Object.entries(OWNER)) {
    if (name !== 'User') removed[name] = await remove(name, { [owner]: { $nin: people } });
  }
  return removed;
}

/** Puts the made-up data back as it was, counted from today. */
async function renewWorld(now) {
  // Only what belongs to the shared people is replaced, never anything of a visitor who is still here.
  const shared = await models.User.find({ provider: 'demo' }).distinct('_id');
  for (const [name, rows] of Object.entries(demoWorld(now))) {
    const wanted = await records(name, rows);
    // Old rows go first. An open time that moved to another day could otherwise clash with one that is leaving.
    await models[name].deleteMany({ $and: [{ _id: { $nin: wanted.map(row => row._id) } }, OWNER[name] ? { [OWNER[name]]: { $in: shared } } : {}] });
    // Each row is replaced in place, so visitors who are looking around never see an empty page.
    if (wanted.length) await models[name].collection.bulkWrite(wanted.map(row => ({ replaceOne: { filter: { _id: row._id }, replacement: row, upsert: true } })), { ordered: false });
  }
}

/** Only one run at a time. Returns its name, or null while another one is at work. */
async function takeTurn(now) {
  const worker = randomUUID();
  try {
    await DemoState.updateOne(
      { ...STATE, $or: [{ workerUntil: null }, { workerUntil: { $lte: now } }] },
      { $set: { worker, workerUntil: new Date(+now + TURN_MS) } }, { upsert: true }
    );
    return worker;
  } catch (err) {
    if (err.code === 11000) return null; // the row is there but didn't match, so it is someone else's turn
    throw err;
  }
}

const isFresh = (state, now) => Boolean(state?.renewedAt) && now - state.renewedAt < RENEW_AFTER;

/**
 * Forgets ended visits, and renews the made-up data once it is a few hours old. The daily job and a new visitor
 * can both ask for this. If it is already being done, nothing happens and the answer is null.
 */
export async function maintainDemo(now = new Date()) {
  assertDemoDatabase();
  const worker = await takeTurn(now);
  if (!worker) {
    logNotice('demo.maintenance_skipped');
    return null;
  }
  const started = Date.now();
  try {
    const removed = await forgetVisits(now);
    const renewed = !isFresh(await DemoState.findOne(STATE).lean(), now);
    if (renewed) {
      await renewWorld(now);
      await DemoState.updateOne({ ...STATE, worker }, { $set: { renewedAt: now } });
    }
    logNotice('demo.maintained', { ms: Date.now() - started, removed, renewed });
    return { removed, renewed };
  } finally {
    await DemoState.updateOne({ ...STATE, worker }, { $unset: { worker: 1, workerUntil: 1 } }).catch(() => {});
  }
}

/** Makes sure there is data to show. While someone else renews it, the older data will do. Only the very first visitors wait. */
async function prepareDemo(now) {
  for (let waited = 0; waited < WAIT_MS; waited += 250) {
    const state = await DemoState.findOne(STATE).lean();
    if (isFresh(state, now) || await maintainDemo(now) || state?.renewedAt) return;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error('The demo data is still being made');
}

/** Returns the account to sign a visitor in to. A student gets their own copy; the other roles are shared. */
export async function enterDemo(role, now = new Date()) {
  assertDemoDatabase();
  await prepareDemo(now);
  if (role !== 'student') return models.User.findById(SHARED_ACCOUNTS[role]).lean();
  const mine = demoStudent(now);
  const demoExpiresAt = new Date(+now + VISIT_MS);
  for (const [name, rows] of Object.entries(mine)) {
    await models[name].collection.insertMany(await records(name, rows.map(row => ({ ...row, demoExpiresAt }))));
  }
  return mine.User[0];
}
