import { JobApplication } from './models.js';

/** Erases what students sent for jobs that are gone. Each of them keeps one line about the job. */
export const eraseApplications = (filter, job, session) => JobApplication.updateMany(filter, {
  $set: { mockScore: null, removedJob: { title: job.title, companyName: job.companyName } },
  $unset: { name: 1, email: 1, message: 1, resumeUrl: 1 },
}, { session });
