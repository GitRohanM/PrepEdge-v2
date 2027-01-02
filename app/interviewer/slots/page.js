'use client';

import { useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import FuseButton from '@/components/ui/react-bits/FuseButton';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { DemoNote } from '@/components/demo/DemoNote';
import { DEMO, problemClass } from '@/lib/demo/mode';
import { dateKey, formatDay, formatTime, sessionFits } from '@/lib/bookings/booking-time';
import { sendJson } from '@/lib/send-json';

// Every half hour from 8:00 AM to 9:00 PM
const times = Array.from({ length: 27 }, (_, index) => `${String(8 + Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`);
const option = time => <option key={time} value={time}>{formatTime(time)}</option>;
const tomorrow = () => dateKey(Date.now() + 86400000);

export default function SlotsPage() {
  const user = useWorkspaceUser();
  const { items, setItems, loading, failed, retry } = useWorkspaceList('/api/slots', 'slots');
  const services = useWorkspaceList('/api/services?interviewer=' + encodeURIComponent(user._id), 'services');
  const [date, setDate] = useState(tomorrow);
  const [start, setStart] = useState('10:00');
  const [end, setEnd] = useState('11:00');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const tooLong = services.items.filter(service => !sessionFits({ date, startTime: start, endTime: end }, service.duration));

  function startAt(next) {
    setStart(next);
    if (end <= next) setEnd(times[times.indexOf(next) + 1]);
  }

  async function add(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const data = await sendJson('/api/slots', 'POST', { slots: [{ date, startTime: start, endTime: end }] });
      setItems(all => [...all, ...data.slots]);
      setNotice(`${formatDay(date)}, ${formatTime(start)} to ${formatTime(end)} is open for booking.`);
    } catch (problem) {
      setError(problem.message);
    }
    setSaving(false);
  }

  async function remove(id) {
    setError('');
    setNotice('');
    try {
      await sendJson('/api/slots', 'DELETE', { id }, { keepalive: true }); // it may be sent while the page closes
      setItems(all => all.filter(slot => slot._id !== id));
    } catch (problem) {
      setError(problem.message);
    }
  }

  const sorted = [...items].sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  const days = [...new Set(sorted.map(slot => slot.date))];

  return (
    <div className="tool-page connect-page">
      <header><div><h1>Availability</h1><p>Times when students can book you. All times are in IST.</p></div></header>
      <DemoNote>Adding times is switched off in the demo.</DemoNote>
      <form className="add-time" onSubmit={add}>
        <fieldset disabled={saving || DEMO}>
          <label className="tool-field">Date<input type="date" required min={tomorrow()} value={date} onChange={event => setDate(event.target.value)} /></label>
          <label className="tool-field">From<select value={start} onChange={event => startAt(event.target.value)}>{times.slice(0, -1).map(option)}</select></label>
          <label className="tool-field">To<select value={end} onChange={event => setEnd(event.target.value)}>{times.filter(time => time > start).map(option)}</select></label>
          <button type="submit" className="ink-button">{saving ? 'Adding…' : 'Add time'}</button>
        </fieldset>
        {date && tooLong.length > 0 && <p>Too short for {tooLong.map(service => `${service.type} (${service.duration} minutes)`).join(', ')}.</p>}
      </form>
      {error && <p className={problemClass(error)} role="alert">{error}</p>}
      <p className="connect-notice" role="status">{notice}</p>
      {failed ? <ErrorCard message="We couldn’t load your times." onRetry={retry} />
        : loading ? <SkeletonCard label="Loading your times" />
        : !days.length ? <EmptyState icon={CalendarRange} title="No times yet" description="Add one above so students can book you." />
        : (
          <ul className="connect-list time-days">
            {days.map(day => (
              <li key={day}>
                <h2>{formatDay(day)}</h2>
                <ul>
                  {sorted.filter(slot => slot.date === day).map(slot => (
                    <li key={slot._id} data-booked={slot.isBooked}>
                      <span>{formatTime(slot.startTime)} to {formatTime(slot.endTime)}</span>
                      {slot.isBooked ? <b>Booked</b> : <FuseButton label="Remove" busyLabel="Removing…" name={`${formatDay(day)}, ${formatTime(slot.startTime)}`}
                        seconds={DEMO ? 0 : undefined /* the demo refuses it anyway */} onCommit={() => remove(slot._id)} />}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
