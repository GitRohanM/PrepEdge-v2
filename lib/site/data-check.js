import { GOES_WITH_ACCOUNT } from '../demo/visits.js';
import { eraseApplications } from '../hiring/job-applications.js';
import * as models from '../models.js';

const { JobApplication, JobListing, Resume, TimeSlot, User } = models;

// Finds old records that today's rules no longer allow. Run it with scripts/check-data.mjs.

/** Times of one expert that overlap. Saving such a time is refused now, but older data can hold some. */
export async function overlappingTimes() {
  const slots = await TimeSlot.find().select('interviewer date startTime endTime isBooked').sort({ interviewer: 1, date: 1, startTime: 1 }).lean();
  const pairs = [];
  let longest; // of the times so far that day, the one that ends last
  for (const slot of slots) {
    const sameDay = longest && longest.date === slot.date && String(longest.interviewer) === String(slot.interviewer);
    if (sameDay && slot.startTime < longest.endTime) pairs.push([longest, slot]);
    if (!sameDay || slot.endTime > longest.endTime) longest = slot;
  }
  return pairs;
}

/** Applications for jobs that no longer exist, but which still hold something the student sent. */
export const forgottenApplications = (limit = 1000) => JobApplication.aggregate([
  { $match: { $or: [
    { removedJob: null }, { mockScore: { $ne: null } },
    ...['name', 'email', 'message', 'resumeUrl'].map(field => ({ [field]: { $exists: true } })),
  ] } },
  { $lookup: { from: JobListing.collection.name, localField: 'job', foreignField: '_id', as: 'listing' } },
  { $match: { 'listing.0': { $exists: false } } },
  { $limit: limit },
  { $project: { removedJob: 1 } },
]);

/** Erases them, a few at a time. It can be stopped and started again, because finished ones are no longer found. */
export async function eraseForgottenApplications(batch = 100) {
  let erased = 0;
  for (let rows = await forgottenApplications(batch); rows.length; rows = await forgottenApplications(batch)) {
    for (const { _id, removedJob } of rows) await eraseApplications({ _id }, removedJob || { title: 'Removed job', companyName: '' });
    erased += rows.length;
  }
  return erased;
}

// Older results kept the text of the resume and the contact details in it. The model no longer knows these fields,
// so the queries go straight to the collection.
const withResumeText = { $or: [{ rawText: { $exists: true } }, { extracted: { $exists: true } }] };
export const resumesWithText = () => Resume.collection.countDocuments(withResumeText);
/** Erases them. The scores and the advice stay. */
export const eraseResumeText = async () => (await Resume.collection.updateMany(withResumeText, { $unset: { rawText: 1, extracted: 1 } })).modifiedCount;

/** Rows of accounts that no longer exist. A request that was still running while its account was deleted can leave one. */
export const rowsWithoutAccount = async () => (await Promise.all(GOES_WITH_ACCOUNT.map(async ([name, owner]) => (await models[name].aggregate([
  { $lookup: { from: User.collection.name, localField: owner, foreignField: '_id', as: 'account' } },
  { $match: { 'account.0': { $exists: false } } },
  { $project: { _id: 1 } },
])).map(({ _id }) => ({ name, _id }))))).flat();
export async function eraseRowsWithoutAccount() {
  const rows = await rowsWithoutAccount();
  for (const { name, _id } of rows) await models[name].deleteOne({ _id });
  return rows.length;
}
