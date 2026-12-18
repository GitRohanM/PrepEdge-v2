'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarDays, Crosshair, Mic } from 'lucide-react';
import { Card } from '@/components/ui/PrepCard';
import { ErrorCard } from '@/components/ui/error-card';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { PRACTICE_ZONE, nextBooking, todaysTasks } from '@/lib/student-progress';
import { usePracticeRound } from './interview-request';

const appointment = new Intl.DateTimeFormat('en-US', {
  weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: PRACTICE_ZONE,
});

export function FocusNext({ skill, role }) {
  const start = usePracticeRound();
  return (
    <Card className="focus-next">
      <div className="panel-title">
        <h2><Crosshair size={18} aria-hidden="true" /> Focus next</h2>
        {skill && <span>Lowest score · {skill.score}%</span>}
      </div>
      <h3>{skill?.name || 'Get your first skill scores'}</h3>
      <p>{skill ? skill.tip : 'Answer a few questions in a mock interview to get a personalised practice tip here.'}</p>
      {skill && (
        <button type="button" className="ink-button small"
          onClick={() => start({ role, questionType: skill.questionType, difficulty: 'Medium', totalQuestions: 3 }, skill)}>
          <Mic size={16} aria-hidden="true" /> Start {skill.questionType.toLowerCase()} mock <ArrowRight size={16} />
        </button>
      )}
    </Card>
  );
}

export function PracticeAgenda({ plan }) {
  const { items, loading, failed, retry } = useWorkspaceList('/api/bookings/mine', 'bookings');
  const tasks = todaysTasks(plan);
  const booking = !loading && nextBooking(items);
  if (!tasks.length && !booking && !failed) return null;
  return (
    <section className="practice-agenda" aria-label="Your schedule">
      {tasks.length > 0 && (
        <Card>
          <div className="panel-title">
            <h2><BookOpen size={19} /> Today’s tasks</h2>
            <Link href="/dashboard/study-plan">Study plan <ArrowRight size={15} /></Link>
          </div>
          <ul>{tasks.map((task, i) => <li key={i}>{task}</li>)}</ul>
        </Card>
      )}
      {failed ? <ErrorCard compact message="We couldn’t check your bookings." onRetry={retry} /> : booking && (
        <Card className="next-expert">
          <div className="panel-title">
            <h2><CalendarDays size={19} /> Next expert session</h2>
            <Link href="/dashboard/bookings">Bookings <ArrowRight size={15} /></Link>
          </div>
          <h3>{booking.service?.type || 'Expert session'}{booking.interviewer?.name && ' with ' + booking.interviewer.name}</h3>
          <p><time dateTime={booking.starts.toISOString()}>{appointment.format(booking.starts)} IST</time>
            {booking.service?.duration && ' · ' + booking.service.duration + ' min'}</p>
          {booking.status === 'paid' && <small>Awaiting confirmation</small>}
        </Card>
      )}
    </section>
  );
}
