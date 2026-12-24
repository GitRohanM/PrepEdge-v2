import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobListing, JobApplication, User } from '@/lib/models';
import { applicationScore } from '@/lib/application-score';
import { listingState } from '@/lib/hiring';
import { applyRouteRateLimit, jsonError, safeJson } from '@/lib/api';
import { objectId } from '@/lib/admin/server';
import { withdrawApplication } from '@/lib/job-applications';
import { applicationSchema, parseWithSchema } from '@/lib/validation';
import { requireAuth } from '@/lib/middleware';
import { transaction } from '@/lib/transaction';

/**
 * The student agrees to share one number, the one on their screen. If their average has changed since,
 * nothing is shared or sent, and they see the new number first.
 */
async function agreedScore(userId, shownScore) {
  const { score, rounds } = await applicationScore(userId);
  if (score !== null && score === shownScore) return { score };
  const message = score === null ? 'You have no interviews scored by AI to share right now.'
    : `Your practice average is now ${score}%. Check the new number, then choose again.`;
  return { changed: jsonError(message, 409, { code: 'SCORE_CHANGED', mockScore: score, scoredRounds: rounds }) };
}

// POST — student applies for a job
export async function POST(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;

  const parsed = parseWithSchema(applicationSchema, await safeJson(request));
  if (!parsed.success) return jsonError(parsed.message);
  const { jobId, message, shareScore, shownScore } = parsed.data;
  const limited = await applyRouteRateLimit(request, 'jobs:apply', {
    subject: auth.userId, limit: 30, windowMs: 60 * 60 * 1000, message: 'You’ve applied for many jobs in the last hour. Please try again later.',
  });
  if (limited) return limited;
  await connectDB();

  const [user, job] = await Promise.all([
    User.findById(auth.userId).lean(),
    JobListing.findById(jobId).lean(),
  ]);

  if (!job) return NextResponse.json({ success:false, message:'Job not found' }, { status:404 });
  if (listingState(job) !== 'Active') return NextResponse.json({ success:false, message:'This job is no longer active' }, { status:400 });

  const { score = null, changed } = shareScore === true ? await agreedScore(auth.userId, shownScore) : {};
  if (changed) return changed;

  const { application, refused } = await transaction(async session => {
    if (await JobApplication.exists({ job: jobId, student: auth.userId }).session(session)) {
      return { refused: ['You have already applied for this job', 400, { code: 'ALREADY_APPLIED' }] };
    }
    // A company that is suspended or not approved gets nobody's details, whatever its jobs say.
    if (!await User.exists({ _id: job.company, isActive: true, isApprovedCompany: { $ne: false } }).session(session)) return { refused: ['This job is no longer active'] };
    // The company may have closed or deleted the job a moment ago. Then nothing may stay behind.
    const counted = await JobListing.updateOne({ _id: jobId, isActive: true }, { $inc: { applicants: 1 } }, { session });
    if (!counted.matchedCount) return { refused: ['This job is no longer active'] };
    const [created] = await JobApplication.create([{
      mockScore: score,
      job:      jobId,
      student:  auth.userId,
      name:     user?.name,
      email:    user?.email,
      message:  message || '',
      status:   'applied',
    }], { session });
    return { application: created };
  });
  if (refused) return jsonError(...refused);

  return NextResponse.json({ success: true, application, message: 'Application submitted successfully!' });
}

// GET — student checks which jobs they have applied for
export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;
  await connectDB();

  const applications = await JobApplication.find({ student: auth.userId })
    .populate('job', 'title companyName location type salary isActive description skills createdAt publishedAt')
    .sort({ createdAt: -1 })
    .lean();

  const { score, rounds } = await applicationScore(auth.userId);
  return NextResponse.json({ success: true, applications, mockScore: score, scoredRounds: rounds });
}

// Sharing is opt-in per application. A later practice session never changes a shared snapshot.
export async function PUT(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;
  const { appId, shareScore, shownScore } = await safeJson(request) || {};
  if (typeof appId !== 'string' || !/^[a-f\d]{24}$/i.test(appId) || typeof shareScore !== 'boolean') {
    return jsonError('Invalid score sharing request');
  }
  await connectDB();
  const application = { _id: appId, student: auth.userId, withdrawnAt: null };
  // Sharing can always be stopped, but not started again once the job is gone.
  if (shareScore) {
    application.removedJob = null;
    const found = await JobApplication.findOne(application).select('job').lean();
    if (!found || !await JobListing.exists({ _id: found.job })) return jsonError('This job was removed, so your score can’t be shared with it.', 404);
  }
  const { score: mockScore = null, changed } = shareScore ? await agreedScore(auth.userId, shownScore) : {};
  if (changed) return changed;
  // Deleting the job marks this application in the same step, so `removedJob` also covers a deletion since the check above.
  const saved = await JobApplication.findOneAndUpdate(application, { $set: { mockScore } }, { returnDocument: 'after', runValidators: true });
  if (!saved) return jsonError('Application not found', 404);
  return NextResponse.json({ success: true, mockScore: saved.mockScore });
}

// The student takes an application back. It can't be undone: what they sent is erased.
export async function DELETE(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;
  const { appId } = await safeJson(request) || {};
  if (!objectId(appId)) return jsonError('Choose an application first.');
  await connectDB();
  const application = await transaction(async session => {
    const withdrawn = await withdrawApplication({ _id: appId, student: auth.userId }, session);
    if (withdrawn) await JobListing.updateOne({ _id: withdrawn.job, applicants: { $gt: 0 } }, { $inc: { applicants: -1 } }, { session, timestamps: false });
    return withdrawn;
  });
  if (!application) return jsonError('This application is already gone. Refresh the page.', 404);
  return NextResponse.json({ success: true, withdrawnAt: application.withdrawnAt });
}
