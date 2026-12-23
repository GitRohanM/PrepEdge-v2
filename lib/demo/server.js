import mongoose from 'mongoose';
import * as models from '../models';
import { DEMO } from './mode';
import { demoStudent } from './student';
import { demoWorld, SHARED_ACCOUNTS } from './world';

const RENEW_AFTER = 6 * 3600000; // keeps jobs open and sessions ahead
const KEEP_VISITORS = 86400000;
const OWNER = { User: '_id', Session: 'user', Resume: 'user', CoachMemory: 'user', Notification: 'user', Subscription: 'user', Booking: 'student', JobApplication: 'student' };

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
 * Removes visitors from before yesterday, with everything they had. The account goes last, so a run that
 * stops halfway is finished by the next one.
 */
export async function forgetVisitors(now = new Date()) {
  assertDemoDatabase();
  const leaving = await models.User.find({ provider: 'demo-visitor', createdAt: { $lt: new Date(now - KEEP_VISITORS) } }).distinct('_id');
  if (!leaving.length) return 0;
  const owned = Object.entries(OWNER).filter(([name]) => name !== 'User');
  await Promise.all(owned.map(([name, field]) => models[name].deleteMany({ [field]: { $in: leaving } })));
  await models.User.deleteMany({ _id: { $in: leaving } });
  return leaving.length;
}

/** Puts the made-up data back as it was, counted from today. */
export async function renewDemo(now = new Date()) {
  assertDemoDatabase();
  const admin = await models.User.findById(SHARED_ACCOUNTS.admin).select('lastLogin').lean();
  if (admin && now - admin.lastLogin < RENEW_AFTER) return false;

  await forgetVisitors(now);
  // Only what belongs to the shared people is replaced, never anything of a visitor who is still here.
  const shared = await models.User.find({ provider: 'demo' }).distinct('_id');
  for (const [name, rows] of Object.entries(demoWorld(now))) {
    const wanted = await records(name, rows);
    // Old rows go first. An open time that moved to another day could otherwise clash with one that is leaving.
    await models[name].deleteMany({ $and: [{ _id: { $nin: wanted.map(row => row._id) } }, OWNER[name] ? { [OWNER[name]]: { $in: shared } } : {}] });
    // Replacing by id means two visitors arriving together write the same thing twice, and never two copies.
    if (wanted.length) await models[name].collection.bulkWrite(wanted.map(row => ({ replaceOne: { filter: { _id: row._id }, replacement: row, upsert: true } })), { ordered: false });
  }
  return true;
}

/** Returns the account to sign a visitor in to. A student gets their own copy; the other roles are shared. */
export async function enterDemo(role, now = new Date()) {
  await renewDemo(now);
  if (role !== 'student') return models.User.findById(SHARED_ACCOUNTS[role]).lean();
  const mine = demoStudent(now);
  for (const [name, rows] of Object.entries(mine)) await models[name].collection.insertMany(await records(name, rows));
  return mine.User[0];
}
