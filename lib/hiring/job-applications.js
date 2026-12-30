import { JobApplication } from '../models.js';

const sent = { name: 1, email: 1, message: 1, resumeUrl: 1 };

/** Takes an application back. The student keeps a line about it, and so can't send another one for the same job. */
export const withdrawApplication = (filter, session) => JobApplication.findOneAndUpdate(
  { ...filter, removedJob: null, withdrawnAt: null },
  { $set: { mockScore: null, withdrawnAt: new Date() }, $unset: sent }, { returnDocument: 'after', session },
).lean();

/** Erases what students sent for jobs that are gone. Each of them keeps one line about the job. */
export const eraseApplications = (filter, job, session) => JobApplication.updateMany(filter, {
  $set: { mockScore: null, removedJob: { title: job.title, companyName: job.companyName } },
  $unset: sent,
}, { session });
