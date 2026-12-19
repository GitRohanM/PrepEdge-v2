import Link from 'next/link';
import { ArrowUpRight, CalendarDays, Check, Clock3, Sparkles, Star, Video } from 'lucide-react';
import { formatBooking, formatDay, formatTime } from '@/lib/booking-time';
import { sessionCountdown } from '@/lib/interviewer-agenda';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { EmptyState } from '@/components/ui/empty-state';
import { JoinSession } from './booking-actions';

function PanelTitle({ icon: Icon, title, path, action = 'Manage' }) {
  return (
    <div className="iv-title">
      <h2><Icon /> {title}</h2>
      <Link href={`/interviewer/${path}`}>{action} <ArrowUpRight /></Link>
    </div>
  );
}

export function NextSession({ booking, now }) {
  if (!booking) return null;
  return (
    <section className="iv-next" aria-label="Next session">
      <div>
        <h2><Video size={17} /> {sessionCountdown(booking.starts, now)}</h2>
        <h3>{booking.student?.name || 'Student'}</h3>
        <p>{booking.service?.type || 'Session'}{booking.service?.duration && ` · ${booking.service.duration} min`}</p>
        <time dateTime={new Date(booking.starts).toISOString()}>{formatBooking(booking)} IST</time>
      </div>
      <JoinSession booking={booking} />
    </section>
  );
}

export function SetupProgress({ steps }) {
  const done = steps.filter(s => s.done).length;
  return (
    <section className="card-base iv-setup">
      <div className="iv-title"><h2><Sparkles /> Setup progress</h2><strong>{done}/{steps.length}</strong></div>
      <ProgressBar value={done / steps.length * 100} label="Setup progress" />
      <ol>
        {steps.map((step, index) => (
          <li key={step.label} className={step.done ? 'is-done' : ''}>
            <span>{step.done ? <><Check size={15} /><span className="sr-only">Done</span></> : index + 1}</span>
            {step.href && !step.done ? <Link href={step.href}>{step.label} <ArrowUpRight size={14} /></Link> : step.label}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function WeekSchedule({ week }) {
  const sessions = week.flatMap(day => day.sessions);
  return (
    <section className="card-base iv-week">
      <PanelTitle icon={CalendarDays} title="Next 7 days" path="bookings" action="View all" />
      <ol className="week-strip">
        {week.map(({ date, sessions }, index) => (
          <li key={date} aria-current={index === 0 ? 'date' : undefined} data-booked={sessions.length > 0}>
            <span className="sr-only">{formatDay(date)}, {sessions.length} confirmed</span>
            <span aria-hidden="true">{formatDay(date).slice(0, 3)}</span>
            <b aria-hidden="true">{Number(date.slice(-2))}</b>
          </li>
        ))}
      </ol>
      {sessions.length ? <ul className="iv-list">
        {sessions.slice(0, 3).map(b => (
          <li key={b._id}>
            <div><h3>{b.student?.name || 'Student'}</h3><p>{formatBooking(b)}</p></div>
            <JoinSession booking={b} />
          </li>
        ))}
      </ul> : <p className="iv-hint">No confirmed sessions in the next seven days.</p>}
      {sessions.length > 3 && <Link className="queue-more" href="/interviewer/bookings">+{sessions.length - 3} more this week</Link>}
    </section>
  );
}

export function ServicesPanel({ services }) {
  return (
    <section className="card-base">
      <PanelTitle title="Your services" icon={Star} path="services" />
      {services.length ? <ul className="iv-list">
        {services.slice(0, 4).map(s => (
          <li key={s._id}>
            <div><h3>{s.type}</h3><p>{s.duration} min</p></div>
            <strong>₹{s.price.toLocaleString('en-IN')}</strong>
          </li>
        ))}
      </ul> : <EmptyState compact icon={Star} title="No services yet" description="Set a duration and price for your first session." />}
    </section>
  );
}

export function SlotsPanel({ slots }) {
  return (
    <section className="card-base">
      <PanelTitle icon={Clock3} title="Next open slots" path="slots" />
      {slots.length ? <ul className="iv-list open-times">
        {slots.slice(0, 4).map(s => (
          <li key={s._id}>
            <h3>{formatDay(s.date)}</h3>
            <p>{formatTime(s.startTime)} – {formatTime(s.endTime)}</p>
          </li>
        ))}
      </ul> : <EmptyState compact icon={Clock3} title="No open slots" description="Add availability so students can book a time." />}
    </section>
  );
}
