'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, FileSearch, Lightbulb, MessagesSquare, Mic, SlidersHorizontal } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { ErrorCard } from '@/components/ui/error-card';
import { Card } from '@/components/ui/PrepCard';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { SkillBreakdown } from '@/components/ui/skill-breakdown';
import { FocusNext, PracticeAgenda } from '@/components/student/practice-agenda';
import { InterviewStats, ScoreChart, WeeklyGoal } from '@/components/student/progress-panels';
import { RecentInterviews } from '@/components/student/recent-interviews';
import { focusSkill } from '@/lib/student-progress';
import './overview.css';

const shortcuts = [
  ['/dashboard/resume', FileSearch, 'Analyze a resume', 'var(--sun)'],
  ['/dashboard/coach', MessagesSquare, 'Ask your AI coach', 'var(--mint)'],
  ['/dashboard/study-plan', Lightbulb, 'View study plan', 'var(--lilac)'],
];

export default function DashboardPage() {
  const user = useWorkspaceUser();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/analytics/overview', { signal: controller.signal })
      .then(r => r.json())
      .then(result => {
        if (controller.signal.aborted) return;
        if (result.success && result.studentProgress) setData(result);
        else setFailed(true);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  const { stats, studentProgress: progress, recentSessions = [] } = data || {};
  const firstName = user?.name?.trim().split(' ')[0];
  const role = user?.role || recentSessions[0]?.role;
  const focus = focusSkill(progress?.dimensions);

  return (
    <div className="overview student-overview">
      <div className="practice-pair">
        <section className="welcome-panel">
          <div>
            <span className="kicker">Your practice space</span>
            <h1>Welcome{!!stats?.totalSessions && ' back'}{firstName && <>, <em>{firstName}</em></>}!</h1>
            <p>{focus && role ? 'Target role · ' + role : 'Choose a role and set up a mock interview.'}</p>
            <Link className={focus ? 'outline-button' : 'ink-button small'} href="/dashboard/interview">
              {focus ? <><SlidersHorizontal size={16} /> Customise interview</> : <><Mic size={17} /> Start mock interview</>}
              <ArrowRight size={16} />
            </Link>
          </div>
          <Image src="/landing/interview-coach.webp" alt="" width={260} height={208} unoptimized />
        </section>
        {progress ? <FocusNext skill={focus} role={role} /> : !failed && <SkeletonCard label="Loading practice suggestion" />}
      </div>
      {failed ? <ErrorCard message="We couldn’t load your progress." onRetry={() => { setFailed(false); setAttempt(n => n + 1); }} /> :
        progress ? <InterviewStats total={stats.totalSessions} progress={progress} /> : (
          <div role="status" aria-label="Loading your progress" className="metric-grid">
            {['completed interviews', 'average score', 'best score'].map(name => <SkeletonCard key={name} label={'Loading ' + name} />)}
          </div>
        )}
      <PracticeAgenda plan={user?.planSummary?.limits?.studyPlanEnabled ? user.studyPlan : null} />
      {progress && (
        <>
          <div className="practice-pair">
            <ScoreChart scores={progress.chart} />
            <WeeklyGoal week={progress.week} />
          </div>
          <div className="practice-pair">
            <RecentInterviews sessions={recentSessions} />
            <Card>
              <div className="panel-title"><h2>Skill breakdown</h2><Link href="/dashboard/analytics">Analytics <ArrowRight size={15}/></Link></div>
              <SkillBreakdown dimensions={progress.dimensions} />
            </Card>
          </div>
        </>
      )}
      <nav className="overview-actions" aria-label="Practice tools">
        {shortcuts.map(([href, Icon, label, color]) => (
          <Link key={href} href={href}><span style={{ background: color }}><Icon size={18}/></span>{label}<ArrowRight size={17}/></Link>
        ))}
      </nav>
    </div>
  );
}
