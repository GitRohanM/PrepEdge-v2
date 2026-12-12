import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { JobListing, JobApplication, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';

// POST — student applies for a job
export async function POST(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();

  const { jobId, message } = await request.json();
  if (!jobId) return NextResponse.json({ success:false, message:'Job ID required' }, { status:400 });

  const [user, job] = await Promise.all([
    User.findById(auth.userId).lean(),
    JobListing.findById(jobId).lean(),
  ]);

  if (!job) return NextResponse.json({ success:false, message:'Job not found' }, { status:404 });
  if (!job.isActive) return NextResponse.json({ success:false, message:'This job is no longer active' }, { status:400 });

  // Check already applied
  const existing = await JobApplication.findOne({ job:jobId, student:auth.userId });
  if (existing) return NextResponse.json({ success:false, message:'You have already applied for this job', code:'ALREADY_APPLIED' }, { status:400 });

  await JobApplication.create({
    job:      jobId,
    student:  auth.userId,
    name:     user?.name,
    email:    user?.email,
    message:  message || '',
    status:   'applied',
  });

  // Increment applicant count on job
  await JobListing.findByIdAndUpdate(jobId, { $inc: { applicants: 1 } });

  return NextResponse.json({ success: true, message: 'Application submitted successfully!' });
}

// GET — student checks which jobs they have applied for
export async function GET(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();

  const applications = await JobApplication.find({ student: auth.userId })
    .populate('job', 'title companyName location type salary isActive description skills createdAt')
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({ success: true, applications });
}
