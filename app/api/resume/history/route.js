import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Resume } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';

export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;
  await connectDB();
  const resumes = await Resume.find({ user: auth.userId }).sort({ createdAt: -1 }).limit(10).select('-rawText').lean();
  return NextResponse.json({ success: true, resumes });
}
