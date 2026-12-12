import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User, Session, Resume, Question } from '@/lib/models';
import { requireAuth } from '@/lib/middleware';

export async function GET(request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  await connectDB();
  const reqUser = await User.findById(auth.userId).lean();
  if (!reqUser?.isAdmin) return NextResponse.json({ success:false, message:'Admin only' }, { status:403 });

  const [
    totalUsers, totalSessions, totalResumes, totalQuestions,
    students, interviewers, companies,
  ] = await Promise.all([
    User.countDocuments(),
    Session.countDocuments({ status:'completed' }),
    Resume.countDocuments(),
    Question.countDocuments({ isActive:true }),
    User.countDocuments({ accountType:'student' }),
    User.countDocuments({ accountType:'interviewer' }),
    User.countDocuments({ accountType:'company' }),
  ]);

  // Average score across all completed sessions
  const scoreAgg = await Session.aggregate([
    { $match: { status:'completed' } },
    { $group: { _id:null, avg:{ $avg:'$summary.avgScore' } } },
  ]);
  const avgScore = Math.round(scoreAgg[0]?.avg || 0);

  return NextResponse.json({
    success: true,
    stats: {
      totalUsers, totalSessions, totalResumes, totalQuestions,
      students, interviewers, companies, avgScore,
    },
  });
}
