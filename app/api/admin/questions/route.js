import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Question, User } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();
  const reqUser = await User.findById(auth.userId).lean();
  if (!reqUser?.isAdmin) return NextResponse.json({ success:false, message:'Admin only' }, { status:403 });
  const url = new URL(request.url);
  const role = url.searchParams.get('role')||'';
  const questions = await Question.find(role?{role}:{}).sort({ role:1, difficulty:1 }).lean();
  return NextResponse.json({ success:true, questions });
}
export async function POST(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();
  const reqUser = await User.findById(auth.userId).lean();
  if (!reqUser?.isAdmin) return NextResponse.json({ success:false, message:'Admin only' }, { status:403 });
  const body = await request.json();
  const q = await Question.create(body);
  return NextResponse.json({ success:true, question:q });
}
export async function DELETE(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();
  const reqUser = await User.findById(auth.userId).lean();
  if (!reqUser?.isAdmin) return NextResponse.json({ success:false, message:'Admin only' }, { status:403 });
  const { questionId } = await request.json();
  await Question.findByIdAndUpdate(questionId, { isActive:false });
  return NextResponse.json({ success:true });
}
