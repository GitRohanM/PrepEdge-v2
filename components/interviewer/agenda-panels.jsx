import Link from 'next/link';
import { Check } from 'lucide-react';
import { formatDay } from '@/lib/bookings/booking-time';
import { meetingUrl, sessionCountdown } from '@/lib/bookings/interviewer-agenda';
import { JoinLink, whenOf } from './booking-card';

export function NextSession({ booking, now }) {
  return (
    <section className="score-band next-session" aria-labelledby="next-title">
      <div>
        <h2 id="next-title">{sessionCountdown(booking.starts, now)}</h2>
        <p><b>{booking.student?.name || 'Student'}</b>{booking.service?.type && ', ' + booking.service.type}{booking.service?.duration && `, ${booking.service.duration} minutes`}</p>
        <p>{whenOf(booking)}</p>
      </div>
      <div>
        <JoinLink booking={booking} className="ink-button light-button" />
        {!meetingUrl(booking.meetingLink) && <Link className="ink-button light-button" href={'/interviewer/bookings#booking-' + booking._id}>Add a meeting link</Link>}
      </div>
    </section>
  );
}

export function SetupProgress({ steps }) {
  return (
    <section className="score-band setup-steps" aria-labelledby="setup-title">
      <div>
        <h2 id="setup-title">Get ready for your first student</h2>
        <p>{steps.filter(step => step.done).length} of {steps.length} steps done</p>
      </div>
      <ol>
        {steps.map(step => (
          <li key={step.label}>
            <span aria-hidden="true">{step.done && <Check size={16} strokeWidth={3} />}</span>
            {step.href && !step.done ? <Link href={step.href}>{step.label}</Link> : <span>{step.label}</span>}
            <span className="sr-only">{step.done ? ', done' : ', not done'}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function WeekSchedule({ week }) {
  const sessions = week.flatMap(day => day.sessions);
  return (
    <section aria-labelledby="week-title">
      <h2 id="week-title">Next 7 days</h2>
      <ol className="week-days">
        {week.map(({ date, sessions: booked }, index) => (
          <li key={date} aria-current={index === 0 ? 'date' : undefined} data-booked={booked.length > 0}>
            <span className="sr-only">{formatDay(date)}, {booked.length} confirmed</span>
            <span aria-hidden="true">{formatDay(date).slice(0, 3)}<b>{Number(date.slice(-2))}</b></span>
          </li>
        ))}
      </ol>
      {sessions.length ? (
        <ul className="plain-list">
          {sessions.map(booking => <li key={booking._id}><b>{booking.student?.name || 'Student'}</b><br />{whenOf(booking)}</li>)}
        </ul>
      ) : <p>No confirmed sessions yet.</p>}
    </section>
  );
}
