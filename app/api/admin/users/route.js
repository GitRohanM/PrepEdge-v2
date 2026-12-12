import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
import { safeJson } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await requireAuth(request, { adminOnly: true, requireActive: true, includeUser: true });
  if (auth.error) return auth.error;
  await connectDB();

  const url    = new URL(request.url);
  const search = url.searchParams.get('search') || '';
  const query  = search ? { $or:[{ name:{ $regex:search, $options:'i' } },{ email:{ $regex:search, $options:'i' } }] } : {};

  const users = await User.find(query)
    .sort({ createdAt:-1 })
    .limit(100)
    .select('name email role accountType stats isAdmin isActive isVerified createdAt lastLogin companyName currentCompany isApprovedInterviewer')
    .lean();

  return NextResponse.json({ success:true, users });
}

// Support both PUT and PATCH
export async function PUT(request)   { return handleUpdate(request); }
export async function PATCH(request) { return handleUpdate(request); }

async function handleUpdate(request) {
  const auth = await requireAuth(request, { adminOnly: true, requireActive: true, includeUser: true });
  if (auth.error) return auth.error;
  await connectDB();

  const body = await safeJson(request);
  if (!body?.userId) return NextResponse.json({ success:false, message:'userId is required' }, { status:400 });
  const { userId, isActive, isAdmin, isApprovedInterviewer } = body;
  const update = {};
  if (isActive !== undefined) update.isActive = isActive;
  if (isAdmin  !== undefined) update.isAdmin  = isAdmin;
  if (isApprovedInterviewer !== undefined) update.isApprovedInterviewer = isApprovedInterviewer;
  await User.findByIdAndUpdate(userId, update);
  return NextResponse.json({ success:true });
}
