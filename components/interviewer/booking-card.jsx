'use client';

import { useState } from 'react';
import { Star, Video } from 'lucide-react';
import { Confirm } from '@/components/practice/Confirm';
import { problemClass } from '@/lib/demo/mode';
import { formatBooking } from '@/lib/bookings/booking-time';
import { meetingUrl } from '@/lib/bookings/interviewer-agenda';

export const whenOf = booking => formatBooking(booking).replace(' · ', ', ') + ' IST';
const rupees = amount => '₹' + Number(amount).toLocaleString('en-IN');
const nameOf = booking => booking.student?.name || 'Student';
const statuses = { paid: 'Waiting for you', confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Declined', refunded: 'Refunded' };

export function JoinLink({ booking, className = 'ink-button small' }) {
  const link = meetingUrl(booking.meetingLink);
  return link && <a className={className} href={link} target="_blank" rel="noopener noreferrer" aria-label={`Join session with ${nameOf(booking)}`}><Video size={18} aria-hidden="true" /> Join session</a>;
}

/** The meeting link and note that the student sees. */
function SessionDetails({ booking, update }) {
  const saved = { link: booking.meetingLink || '', notes: booking.interviewerNotes || '' };
  const [link, setLink] = useState(saved.link);
  const [notes, setNotes] = useState(saved.notes);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const changed = link !== saved.link || notes !== saved.notes;

  async function save(event) {
    event.preventDefault();
    if (link.trim() && !meetingUrl(link)) return setError('Enter the full meeting link, starting with https://.');
    setSaving(true);
    setError('');
    try {
      const next = await update(booking._id, { meetingLink: link.trim(), interviewerNotes: notes.trim() });
      setLink(next.meetingLink || '');
      setNotes(next.interviewerNotes || '');
    } catch (problem) {
      setError(problem.message);
    }
    setSaving(false);
  }

  return (
    <form className="session-details" onSubmit={save} noValidate>
      <fieldset disabled={saving}>
        <label className="tool-field">Meeting link<input type="url" maxLength={500} value={link} placeholder="https://meet.google.com/" onChange={event => setLink(event.target.value)} /></label>
        <label className="tool-field">Note for the student<textarea rows={2} maxLength={2000} value={notes} onChange={event => setNotes(event.target.value)} /></label>
      </fieldset>
      {error && <p className={problemClass(error)} role="alert">{error}</p>}
      {changed && <button type="submit" className="ink-button small" disabled={saving}>{saving ? 'Saving…' : 'Save link and note'}</button>}
    </form>
  );
}

/** One booking with everything the expert can do to it. `row` comes from bookingGroups. */
export function BookingCard({ row, update, onChanged, details = false }) {
  const { booking, started } = row;
  const [busy, setBusy] = useState('');
  const [declining, setDeclining] = useState(false);
  const [error, setError] = useState('');
  const missed = booking.status === 'paid' && started;
  const name = nameOf(booking);

  async function change(status) {
    if (busy) return;
    setBusy(status);
    setError('');
    try {
      await update(booking._id, { status });
      onChanged?.({ confirmed: `Session with ${name} confirmed.`, cancelled: `Session with ${name} declined.`, completed: `Session with ${name} marked as completed.` }[status]);
    } catch (problem) {
      if (problem.data?.code === 'CONFIRMATION_CLOSED') onChanged?.(problem.message);
      else setError(problem.message);
    }
    setBusy('');
  }

  return (
    <li id={'booking-' + booking._id}>
      <div>
        <p className="booking-when">{whenOf(booking)}</p>
        <h3>{name}</h3>
        <p>{booking.service?.type || 'Session'}{booking.service?.duration && `, ${booking.service.duration} minutes`}
          {booking.amount != null && `. Student paid ${rupees(booking.amount)}${booking.discount > 0 ? `, after a ${rupees(booking.discount)} Elite discount` : ''}`}</p>
        <p><b className="booking-status" data-status={missed ? 'help' : booking.status}>{missed ? 'Not answered in time' : statuses[booking.status] || 'Status unavailable'}</b>
          {missed && ' This request is already in the refund queue.'}
          {booking.status === 'confirmed' && !row.ended && !meetingUrl(booking.meetingLink) && ' Add a meeting link so the student can join.'}</p>
        {booking.studentNotes && <blockquote><b>What {name} wants to work on</b>{booking.studentNotes}</blockquote>}
        {details && booking.student?.email && <p className="booking-email">{booking.student.email}</p>}
        {details && booking.status === 'confirmed' && <SessionDetails booking={booking} update={update} />}
        {error && <p className={problemClass(error)} role="alert">{error}</p>}
      </div>
      <div className="booking-action">
        {booking.status === 'paid' && <>
          {!missed && <button type="button" className="ink-button small" disabled={!!busy} onClick={() => change('confirmed')}>{busy === 'confirmed' ? 'Accepting…' : 'Accept'}</button>}
          <button type="button" className="ink-button small outline-button" disabled={!!busy} onClick={() => setDeclining(true)}>{busy === 'cancelled' ? 'Declining…' : 'Decline'}</button>
        </>}
        {booking.status === 'confirmed' && !row.ended && <JoinLink booking={booking} />}
        {booking.status === 'confirmed' && started && <button type="button" className="ink-button small outline-button" disabled={!!busy} onClick={() => change('completed')}>{busy ? 'Saving…' : 'Mark as completed'}</button>}
        {booking.status === 'completed' && booking.rating > 0 && <p className="your-rating"><Star size={18} aria-hidden="true" /> {booking.rating} of 5</p>}
      </div>
      {declining && <Confirm title="Decline this session?" action="Decline session" onClose={() => setDeclining(false)} onConfirm={() => change('cancelled')}
        text={`${name} booked ${whenOf(booking)} and has already paid. PrepEdge will need to refund them. You can’t undo this.`} />}
    </li>
  );
}
