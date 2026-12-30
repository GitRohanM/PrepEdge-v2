import { after, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobApplication, JobListing } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { jsonError, safeJson, sendNotification } from '@/lib/api';
import { applicantFilter, applicantPage, applicantSummary } from '@/lib/hiring/applicants';
import { applicantStages, applicationStages } from '@/lib/hiring/hiring';
import { logError } from '@/lib/logger';
import { pageFrom } from '@/lib/paging';

const company = { accountType: 'company', requireActive: true };

const ownedJobs = companyId => JobListing.find({ company: companyId }).select('title').sort({ createdAt: -1 }).lean();
const ids = jobs => jobs.map(job => job._id);

/** One page of applicants. The first page also has the numbers that are about all of them. */
export async function GET(request) {
  const auth = await requireAuth(request, company);
  if (auth.error) return auth.error;
  await connectDB();
  const { searchParams } = new URL(request.url);
  const asked = Object.fromEntries(['job', 'stage', 'score', 'order'].map(name => [name, searchParams.get(name) || '']));
  const page = pageFrom(searchParams, 20);
  const jobs = await ownedJobs(auth.userId);
  const filter = applicantFilter(jobs, asked);
  const [rows, total, summary] = await Promise.all([
    applicantPage(filter, asked.order, page), JobApplication.countDocuments(filter), page.page === 1 ? applicantSummary(jobs, asked.job) : undefined,
  ]);

  const byId = new Map(jobs.map(job => [String(job._id), job]));
  const applications = rows.map(row => ({ ...row, job: byId.get(String(row.job)) }));
  return NextResponse.json({ success: true, applications, pagination: page.pagination(rows, total), summary });
}

export async function PUT(request) {
  const auth = await requireAuth(request, company);
  if (auth.error) return auth.error;
  const { appId, status, previousStatus } = await safeJson(request) || {};
  if (typeof appId !== 'string' || !/^[a-f\d]{24}$/i.test(appId) || !applicationStages.includes(status)) {
    return jsonError('Invalid application or stage');
  }
  await connectDB();
  const filter = { _id: appId, job: { $in: ids(await ownedJobs(auth.userId)) }, withdrawnAt: null };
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
          const { sendApplicationStatusEmail } = await import('@/lib/email/email');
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
