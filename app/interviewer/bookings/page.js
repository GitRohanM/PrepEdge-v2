'use client';

import { useEffect, useState } from 'react';
import { Calendar, FileText } from 'lucide-react';
import { BookingActions, BookingBadges } from '@/components/interviewer/booking-actions';
import { useBookings } from '@/components/interviewer/use-bookings';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { formatBooking } from '@/lib/booking-time';
import { meetingUrl } from '@/lib/interviewer-agenda';

function SessionDetails({ booking, update }) {
  const [link, setLink] = useState(booking.meetingLink || '');
  const [notes, setNotes] = useState(booking.interviewerNotes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dirty = link !== (booking.meetingLink || '') || notes !== (booking.interviewerNotes || '');

  async function save(status) {
    const payload = status ? { status } : {};
    if (dirty && status !== 'cancelled') {
      if (link.trim() && !meetingUrl(link)) throw new Error('Use a complete meeting URL starting with https:// or http://.');
      payload.meetingLink = link.trim();
      payload.interviewerNotes = notes.trim();
    }
    setSaving(true);
    setError('');
    try {
      const saved = await update(booking._id, payload);
      setLink(saved.meetingLink || '');
      setNotes(saved.interviewerNotes || '');
    } finally {
      setSaving(false);
    }
  }

  return (
    <fieldset className="iv-details" disabled={saving}>
      <div className="iv-fields">
        <label>Meeting link
          <Input type="url" value={link} placeholder="https://meet.google.com/…" onChange={e => setLink(e.target.value)} />
        </label>
        <label>Note for student
          <Textarea value={notes} rows={2} placeholder="Share a prep tip or resource…" onChange={e => setNotes(e.target.value)} />
        </label>
      </div>
      <div className="iv-controls">
        <BookingActions booking={booking} editing onUpdate={(_, payload) => save(payload.status)} />
        {dirty && <button className="outline-button" onClick={() => save().catch(err => setError(err.message))}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>}
      </div>
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}

export default function InterviewerBookingsPage() {
  const { items, update, loading, failed, retry } = useBookings();
  useEffect(() => {
    if (!loading && location.hash.startsWith('#booking-')) {
      const target = document.getElementById(location.hash.slice(1));
      target?.scrollIntoView({ block: 'center' });
      target?.querySelector('input')?.focus({ preventScroll: true });
    }
  }, [loading]);

  if (failed) return <ErrorCard message="We couldn’t load your bookings." onRetry={retry} />;
  if (loading) return <SkeletonCard label="Loading bookings" />;

  return (
    <div className="iv-stack iv-bookings">
      <header className="iv-header">
        <div>
          <h1>Session <span className="gradient-text">bookings</span></h1>
          <p>Review requests, share meeting links and manage sessions. All times are in IST.</p>
        </div>
      </header>
      {!items.length && <EmptyState icon={Calendar} title="No bookings yet" description="Sessions will appear here when students book a time." />}
      {items.map(b => (
        <article className="card-base" key={b._id} id={`booking-${b._id}`}>
          <div className="queue-person">
            <h2>{b.service?.type || 'Session'}</h2>
            <BookingBadges booking={b} />
          </div>
          <p><strong>{b.student?.name || 'Student'}</strong>{b.student?.email && ' · ' + b.student.email}</p>
          <div className="iv-session-meta">
            <span><Calendar size={16} /> {formatBooking(b)}</span>
            {b.service?.duration && <span>{b.service.duration} min</span>}
            {b.amount != null && <span>Student paid ₹{b.amount.toLocaleString('en-IN')}{b.discount > 0 && `, after a ₹${b.discount.toLocaleString('en-IN')} Elite discount`}</span>}
          </div>
          {b.studentNotes && <p className="iv-notes"><FileText size={16} /> {b.studentNotes}</p>}
          {(b.status === 'paid' || b.status === 'confirmed') && (
            <SessionDetails booking={b} update={update} />
          )}
        </article>
      ))}
    </div>
  );
}
