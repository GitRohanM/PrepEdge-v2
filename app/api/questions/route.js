import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Question } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';
export async function GET(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();
  const url = new URL(request.url);
  const role = url.searchParams.get('role');
  const difficulty = url.searchParams.get('difficulty');
  const query = { isActive:true };
  if (role) query.role = role;
  if (difficulty && difficulty !== 'Mixed') query.difficulty = difficulty;
  const questions = await Question.find(query).select('text category difficulty keyConcepts').lean();
  return NextResponse.json({ success:true, questions });
}
