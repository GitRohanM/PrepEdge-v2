'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarDays, Mic } from 'lucide-react';
import { Card } from '@/components/ui/PrepCard';
import { ErrorCard } from '@/components/ui/error-card';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { useNow } from '@/components/ui/use-now';
import { formatBooking } from '@/lib/bookings/booking-time';
import { nextBooking, todaysTasks } from '@/lib/practice/student-progress';
import { topicName } from '@/lib/wording';
import SpringCheck from '@/components/ui/react-bits/SpringCheck';
import { usePracticeRound } from './interview-request';
import { usePlanTicks } from './use-plan-ticks';

export function FocusNext({ skill, role }) {
  const start = usePracticeRound();
  return (
    <section className={'focus-next' + (skill ? ' has-score' : '')} aria-label="Focus next">
      {skill && <p className="focus-score"><b>{skill.score}</b> Your lowest skill</p>}
      <h2>{skill?.name || 'Get your first skill scores'}</h2>
      <p>{skill ? skill.tip : 'Answer a few questions in a mock interview to get a personal practice tip here.'}</p>
      {skill && (
        <button type="button" className="ink-button small"
          onClick={() => start({ role, questionType: skill.questionType, difficulty: 'Medium', totalQuestions: 3 }, skill)}>
          <Mic size={16} aria-hidden="true" /> Start {topicName(skill.questionType).toLowerCase()} mock
        </button>
      )}
    </section>
  );
}

export function PracticeAgenda({ plan }) {
  const { items, loading, failed, retry } = useWorkspaceList('/api/bookings/mine?view=open', 'bookings');
  const tasks = todaysTasks(plan);
  const { isDone, tick, error } = usePlanTicks(plan);
  const now = useNow();
  const booking = !loading && nextBooking(items, now);
  if (!tasks.length && !booking && !failed) return null;
  return (
    <section className="practice-agenda" aria-label="Your schedule">
      {tasks.length > 0 && (
        <Card>
          <div className="panel-title">
            <h2><BookOpen size={19} /> Today’s tasks</h2>
            <Link href="/dashboard/study-plan">Study plan <ArrowRight size={15} /></Link>
          </div>
          <ul>{tasks.map(({ day, task, text }) => (
            <li key={day + '-' + task}><SpringCheck label={text} checked={isDone(day, task)} onChange={ticked => tick(day, task, text, ticked)} /></li>
          ))}</ul>
          {error && <p className="form-error" role="alert">{error}</p>}
        </Card>
      )}
      {failed ? <ErrorCard compact message="We couldn’t check your bookings." onRetry={retry} /> : booking && (
        <Card className="next-expert">
          <div className="panel-title">
            <h2><CalendarDays size={19} /> Next expert session</h2>
            <Link href="/dashboard/bookings">Bookings <ArrowRight size={15} /></Link>
          </div>
          <h3>{booking.service?.type || 'Expert session'}{booking.interviewer?.name && ' with ' + booking.interviewer.name}</h3>
          <p><time dateTime={booking.starts.toISOString()}>{formatBooking(booking)} IST</time>
            {booking.service?.duration && ' · ' + booking.service.duration + ' min'}</p>
          {booking.status === 'paid' && <small>Awaiting confirmation</small>}
        </Card>
      )}
    </section>
  );
}
