import { after, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobApplication, JobListing } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { jsonError, safeJson, sendNotification } from '@/lib/api';
import { applicantStages, applicationStages } from '@/lib/hiring';
import { logError } from '@/lib/logger';

const company = { accountType: 'company', requireActive: true };

async function ownedJobs(companyId) {
  const jobs = await JobListing.find({ company: companyId }).select('_id').lean();
  return jobs.map(j => j._id);
}

export async function GET(request) {
  const auth = await requireAuth(request, company);
  if (auth.error) return auth.error;
  await connectDB();
  const applications = await JobApplication.find({ job: { $in: await ownedJobs(auth.userId) }, withdrawnAt: null })
    .populate('job', 'title')
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({ success: true, applications });
}

export async function PUT(request) {
  const auth = await requireAuth(request, company);
  if (auth.error) return auth.error;
  const { appId, status, previousStatus } = await safeJson(request) || {};
  if (typeof appId !== 'string' || !/^[a-f\d]{24}$/i.test(appId) || !applicationStages.includes(status)) {
    return jsonError('Invalid application or stage');
  }
  await connectDB();
  const filter = { _id: appId, job: { $in: await ownedJobs(auth.userId) }, withdrawnAt: null };
  const current = await JobApplication.findOne(filter).select('status').lean();
  if (!current) return jsonError('Application not found', 404);
  if (current.status === status) return NextResponse.json({ success: true, status });
  if (previousStatus && previousStatus !== current.status) return jsonError('Stage changed. Refresh to see the latest status.', 409);

  const app = await JobApplication.findOneAndUpdate(
    { ...filter, status: current.status },
    { $set: { status }, $addToSet: { stagesReached: { $each: [current.status, status] } } },
    { returnDocument: 'after', runValidators: true }
  ).populate('job', 'title companyName').populate('student', 'name email');
  if (!app) return jsonError('Stage changed. Refresh to see the latest status.', 409);

  if (app.student && app.job && status !== 'applied') {
    const details = { status, jobTitle: app.job.title, company: app.job.companyName };
    if (app.student.email) {
      // The company doesn't wait for the email. Without after(), Vercel may stop this work once the answer is sent.
      after(async () => {
        try {
          const { sendApplicationStatusEmail } = await import('@/lib/email');
          await sendApplicationStatusEmail(app.student.name, app.student.email, details);
        } catch (err) {
          logError('hiring.status_email_failed', { message: err.message, applicationId: String(app._id) });
        }
      });
    }
    await sendNotification(
      app.student._id, 'application_status', 'Application update',
      `Your application for ${app.job.title} at ${app.job.companyName} has a new status: ${applicantStages[status]}.`,
      { applicationId: app._id, jobId: app.job._id }, '/dashboard/jobs'
    );
  }
  return NextResponse.json({ success: true, status });
}
