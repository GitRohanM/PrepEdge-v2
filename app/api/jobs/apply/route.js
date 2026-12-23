import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobListing, JobApplication, User } from '@/lib/models';
import { applicationScore } from '@/lib/application-score';
import { listingState } from '@/lib/hiring';
import { jsonError, safeJson } from '@/lib/api';
import { requireAuth } from '@/lib/middleware';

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
  await connectDB();

  const { jobId, message, shareScore, shownScore } = await safeJson(request) || {};
  if (typeof jobId !== 'string' || !/^[a-f\d]{24}$/i.test(jobId)) return NextResponse.json({ success:false, message:'Job ID required' }, { status:400 });

  const [user, job] = await Promise.all([
    User.findById(auth.userId).lean(),
    JobListing.findById(jobId).lean(),
  ]);

  if (!job) return NextResponse.json({ success:false, message:'Job not found' }, { status:404 });
  if (listingState(job) !== 'Active') return NextResponse.json({ success:false, message:'This job is no longer active' }, { status:400 });

  // Check already applied
  const existing = await JobApplication.findOne({ job:jobId, student:auth.userId });
  if (existing) return NextResponse.json({ success:false, message:'You have already applied for this job', code:'ALREADY_APPLIED' }, { status:400 });

  const { score = null, changed } = shareScore === true ? await agreedScore(auth.userId, shownScore) : {};
  if (changed) return changed;

  const application = await JobApplication.create({
    mockScore: score,
    job:      jobId,
    student:  auth.userId,
    name:     user?.name,
    email:    user?.email,
    message:  message || '',
    status:   'applied',
  });

  // The company may have deleted the job a moment ago. Then nothing may stay behind.
  const counted = await JobListing.updateOne({ _id: jobId }, { $inc: { applicants: 1 } });
  if (!counted.matchedCount) {
    await JobApplication.deleteOne({ _id: application._id });
    return jsonError('This job is no longer active');
  }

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
  const { score: mockScore = null, changed } = shareScore ? await agreedScore(auth.userId, shownScore) : {};
  if (changed) return changed;
  const saved = await JobApplication.findOneAndUpdate(
    // Sharing can always be stopped, but not started again once the job is gone.
    { _id: appId, student: auth.userId, ...(shareScore && { removedJob: null }) }, { $set: { mockScore } }, { new: true, runValidators: true }
  );
  if (!saved) return jsonError('Application not found', 404);
  return NextResponse.json({ success: true, mockScore: saved.mockScore });
}
