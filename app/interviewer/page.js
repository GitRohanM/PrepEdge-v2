'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Calendar, CheckCircle2, Clock, IndianRupee, Plus, Star } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { CountUp } from '@/components/ui/count-up';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard, Skeleton } from '@/components/ui/skeleton-card';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { useBookings } from '@/components/interviewer/use-bookings';
import { BookingQueue } from '@/components/interviewer/booking-queue';
import { NextSession, ServicesPanel, SetupProgress, SlotsPanel, WeekSchedule } from '@/components/interviewer/agenda-panels';
import { interviewerAgenda, setupSteps } from '@/lib/interviewer-agenda';

function Stats({ bookings, services, open }) {
  const earnings = bookings.filter(b => ['confirmed', 'completed'].includes(b.status))
    .reduce((sum, b) => sum + (b.amount || 0), 0);
  const stats = [
    [Star, 'Services', services.length],
    [Calendar, 'Open slots', open.length],
    [Clock, 'Pending', bookings.filter(b => b.status === 'paid').length],
    [IndianRupee, 'Earnings', `₹${earnings.toLocaleString('en-IN')}`],
  ];
  return (
    <div className="iv-stats">
      {stats.map(([Icon, label, value]) => (
        <div key={label} className="card-base stat-v2">
          <div className="stat-v2-icon"><Icon size={22} strokeWidth={1.8} /></div>
          <div>
            <div className="stat-v2-value"><CountUp value={value} /></div>
            <div className="stat-v2-label">{label}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function InterviewerDashboard() {
  const user = useWorkspaceUser();
  const bookings = useBookings();
  const services = useWorkspaceList(`/api/services?interviewer=${encodeURIComponent(user._id)}`, 'services');
  const slots = useWorkspaceList('/api/slots', 'slots');
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  const lists = [bookings, services, slots];
  if (lists.some(l => l.failed)) {
    return <ErrorCard message="We couldn’t load your interviewer dashboard." onRetry={() => lists.forEach(l => l.retry())} />;
  }
  if (lists.some(l => l.loading)) return (
    <div className="iv-stack">
      <Skeleton className="h-8 w-64" />
      <div className="iv-stats">{[1, 2, 3, 4].map(i => <SkeletonCard key={i} className="h-28" />)}</div>
      <SkeletonCard className="h-64" label="Loading interviewer dashboard" />
    </div>
  );

  const { next, open, week } = interviewerAgenda(bookings.items, slots.items, now);
  const steps = setupSteps(user, services.items, slots.items);
  const complete = steps.every(s => s.done);

  async function update(id, payload) {
    const booking = await bookings.update(id, payload);
    if (booking.status === 'cancelled' && booking.slot?.isBooked === false) {
      slots.setItems(items => items.map(s => s._id === booking.slot._id ? { ...s, isBooked: false } : s));
    }
    return booking;
  }

  return (
    <div className="iv-stack interviewer-home">
      <header className="iv-header">
        <div>
          <div className="iv-greeting">
            <h1>Welcome, <span className="gradient-text">{user.name?.split(' ')[0] || 'Interviewer'}</span></h1>
            {complete && <span className="setup-chip"><CheckCircle2 size={15} /> Setup complete</span>}
          </div>
          <p>Manage your sessions and availability. All times are in IST.</p>
        </div>
        <Link href="/interviewer/slots" className="ink-button small"><Plus size={16} /> Add availability</Link>
      </header>
      {!user.isApprovedInterviewer && (
        <p className="iv-approval"><AlertTriangle size={18} /> Approval pending. Your profile will be visible to students after admin approval.</p>
      )}
      <Stats bookings={bookings.items} services={services.items} open={open} />
      <div className="iv-columns">
        <div className="iv-stack">
          <NextSession booking={next} now={now} />
          <BookingQueue bookings={bookings.items} update={update} />
          <ServicesPanel services={services.items} />
        </div>
        <div className="iv-stack">
          {complete ? <WeekSchedule week={week} /> : <SetupProgress steps={steps} />}
          <SlotsPanel slots={open} />
        </div>
      </div>
    </div>
  );
}
