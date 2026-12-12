import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobApplication, JobListing } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { safeJson } from '@/lib/api';
import { sendNotification } from '@/lib/api';

// GET — company sees all applicants for their jobs
export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'company', requireActive: true });
  if (auth.error) return auth.error;
  await connectDB();

  const myJobs = await JobListing.find({ company: auth.userId }).select('_id title').lean();
  const jobIds = myJobs.map(j => j._id);

  const applications = await JobApplication.find({ job: { $in: jobIds } })
    .populate('job', 'title')
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({ success: true, applications });
}

// PUT — update application status (shortlist, reject)
export async function PUT(request) {
  const auth = await requireAuth(request, { accountType: 'company', requireActive: true });
  if (auth.error) return auth.error;
  const body = await safeJson(request);
  const appId = body?.appId;
  const status = body?.status;
  if (!appId || !status) return NextResponse.json({ success: false, message: 'appId and status are required' }, { status: 400 });
  await connectDB();
  const app = await JobApplication.findByIdAndUpdate(appId, { status }, { new: true })
    .populate('job', 'title companyName')
    .populate('student', 'name email');

  // Send status update email to student (non-blocking)
  if (app?.student?.email && ['shortlisted','rejected','reviewed'].includes(status)) {
    try {
      const { sendApplicationStatusEmail } = await import('@/lib/email');
      sendApplicationStatusEmail(
        app.student.name,
        app.student.email,
        { status, jobTitle: app.job?.title, company: app.job?.companyName }
      ).catch(() => {});
    } catch { /* non-critical */ }
  }

  // Send notification to student
  if (app?.student && ['shortlisted','rejected','reviewed'].includes(status)) {
    const statusMessages = {
      shortlisted: `Congratulations! You've been shortlisted for ${app.job?.title || 'the position'}`,
      rejected: `Your application for ${app.job?.title || 'the position'} has been reviewed`,
      reviewed: `Your application for ${app.job?.title || 'the position'} is under review`,
    };
    if (statusMessages[status]) {
      sendNotification(
        app.student._id || app.student,
        'application_status',
        'Application Update',
        statusMessages[status],
        { applicationId: app._id, jobId: app.job._id },
        '/dashboard/jobs'
      );
    }
  }

  return NextResponse.json({ success: true });
}
