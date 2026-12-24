import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Resume } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { objectId } from '@/lib/admin/server';
import { jsonError, safeJson } from '@/lib/api';

export async function GET(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;
  await connectDB();
  const resumes = await Resume.find({ user: auth.userId }).sort({ createdAt: -1 }).limit(10).select('-rawText -extracted').lean();
  return NextResponse.json({ success: true, resumes });
}

/** Deletes one result for good. It doesn't give the analysis back. */
export async function DELETE(request) {
  const auth = await requireAuth(request, { accountType: 'student' });
  if (auth.error) return auth.error;
  const { id } = await safeJson(request) || {};
  if (!objectId(id)) return jsonError('Choose an analysis first.');
  await connectDB();
  const { deletedCount } = await Resume.deleteOne({ _id: id, user: auth.userId });
  return deletedCount ? NextResponse.json({ success: true }) : jsonError('This analysis is already deleted.', 404);
}
