'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, FileSearch, Lightbulb, MessagesSquare } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { ErrorCard } from '@/components/ui/error-card';
import { Card } from '@/components/ui/PrepCard';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { SkillBreakdown } from '@/components/ui/skill-breakdown';
import { FirstSteps } from '@/components/student/first-steps';
import { FocusNext, PracticeAgenda } from '@/components/student/practice-agenda';
import { InterviewStats, ScoreChart, WeeklyGoal } from '@/components/student/progress-panels';
import { RecentInterviews } from '@/components/student/recent-interviews';
import { focusSkill } from '@/lib/practice/student-progress';
import { fetchWithSession } from '@/lib/fetch-with-session';
import './overview.css';

const shortcuts = [
  ['/dashboard/resume', FileSearch, 'Analyze a resume'],
  ['/dashboard/coach', MessagesSquare, 'Ask your AI coach'],
  ['/dashboard/study-plan', Lightbulb, 'View study plan'],
];

export default function DashboardPage() {
  const user = useWorkspaceUser();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchWithSession('/api/analytics/overview', { signal: controller.signal })
      .then(r => r.json())
      .then(result => {
        if (controller.signal.aborted) return;
        if (result.success && result.studentProgress) setData(result);
        else setFailed(true);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  const { stats, studentProgress: progress, recentSessions = [], firstSteps } = data || {};
  const firstName = user?.name?.trim().split(' ')[0];
  const role = user?.role || recentSessions[0]?.role;
  const focus = focusSkill(progress?.dimensions);

  return (
    <div className="overview student-overview">
      <div className="overview-hero">
        <section className="welcome-panel">
          <Image src="/landing/room/seat.webp" alt="" width={1920} height={1080} unoptimized loading="eager" />
          <h1>Welcome{!!stats?.totalSessions && ' back'}{firstName && ', ' + firstName}.</h1>
          <p>{role ? 'Practicing for ' + role + ' roles.' : 'Choose a role and practice your first interview.'}</p>
          <Link className="ink-button light-button" href="/dashboard/interview">Set up an interview</Link>
        </section>
        {progress ? <FocusNext skill={focus} role={role} /> : !failed && <SkeletonCard label="Loading practice suggestion" />}
      </div>
      {firstSteps && <FirstSteps owner={user?._id} done={{ ...firstSteps, role: Boolean(user?.role) }} />}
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
            <RecentInterviews sessions={recentSessions} onScored={() => setAttempt(n => n + 1)} />
            <Card>
              <div className="panel-title"><h2>Skill breakdown</h2><Link href="/dashboard/analytics">Analytics <ArrowRight size={15}/></Link></div>
              <SkillBreakdown dimensions={progress.dimensions} />
            </Card>
          </div>
        </>
      )}
      <nav className="overview-actions" aria-label="Practice tools">
        {shortcuts.map(([href, Icon, label]) => (
          <Link key={href} href={href}><Icon size={20} aria-hidden="true" />{label}<ArrowRight size={17}/></Link>
        ))}
      </nav>
    </div>
  );
}
