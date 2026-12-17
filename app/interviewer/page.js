'use client';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { CountUp } from '@/components/ui/count-up';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Star, Calendar, Clock, IndianRupee, ArrowUpRight, Users, AlertTriangle, Sparkles, Plus } from 'lucide-react';
import { SkeletonCard, Skeleton } from '@/components/ui/skeleton-card';

export default function InterviewerDashboard() {
  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);

  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setLoadFailed(false);
    setLoading(true);
    Promise.all([
      fetch('/api/users/me', { credentials: 'include' }).then(r => r.json()),
      fetch('/api/bookings/mine', { credentials: 'include' }).then(r => r.json()),
      fetch('/api/services', { credentials: 'include' }).then(r => r.json()),
      fetch('/api/slots', { credentials: 'include' }).then(r => r.json()),
    ]).then(([userRes, bookingsRes, servicesRes, slotsRes]) => {
      if (!userRes.success || !bookingsRes.success || !servicesRes.success || !slotsRes.success) return setLoadFailed(true);
      if (userRes.success) setUser(userRes.user);
      if (bookingsRes.success) setBookings(bookingsRes.bookings || []);
      if (servicesRes.success) setServices((servicesRes.services || []).filter(s => !s.interviewer || String(s.interviewer?._id || s.interviewer) === String(userRes.user?._id || '')));
      if (slotsRes.success) setSlots(slotsRes.slots || []);
    }).catch(() => setLoadFailed(true)).finally(() => setLoading(false));
  }, [attempt]);

  if (loadFailed) return <ErrorCard message="We couldn’t load your interviewer dashboard." onRetry={() => setAttempt(n => n + 1)} />;
  if (loading) return (
    <div>
      <div className="page-header"><Skeleton className="h-8 w-64 mb-3" /><Skeleton className="h-4 w-80" /></div>
      <div className="bento-grid">
        {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} className="col-3 h-28" />)}
        <SkeletonCard className="col-6 h-64" /><SkeletonCard className="col-6 h-64" />
      </div>
    </div>
  );

  const earnings = bookings.filter(b => ['confirmed', 'completed'].includes(b.status)).reduce((sum, b) => sum + (b.amount || 0), 0);
  const openSlots = slots.filter(s => !s.isBooked).length;
  const pendingBookings = bookings.filter(b => b.status === 'paid');

  const steps = [
    { done: !!user?.interviewerBio, label: 'Add your bio and expertise', href: '/interviewer/profile' },
    { done: services.length > 0, label: 'Set up services and pricing', href: '/interviewer/services' },
    { done: slots.length > 0, label: 'Publish availability slots', href: '/interviewer/slots' },
    { done: !!user?.isApprovedInterviewer, label: 'Get admin approval', href: null },
  ];
  const completedSteps = steps.filter(s => s.done).length;
  const progress = Math.round((completedSteps / steps.length) * 100);

  return (
    <div>
      {/* Page Header */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1>Welcome, {user?.name?.split(' ')[0] || 'Interviewer'}</h1>
          <p>Manage your services, availability, and booked sessions.</p>
        </div>
        <Link href="/interviewer/slots" className="btn-primary-v2">
          <Plus size={15} /> Add availability
        </Link>
      </div>

      {/* Approval Alert */}
      {user && !user.isApprovedInterviewer && (
        <div className="flex items-center gap-3.5 p-4 px-5 rounded-[14px] bg-amber-50 dark:bg-amber-500/10 border-[1.5px] border-amber-200 dark:border-amber-500/20 mb-6">
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center shrink-0">
            <AlertTriangle size={18} color="#d97706" strokeWidth={2} />
          </div>
          <div>
            <div className="text-sm font-bold text-amber-900 dark:text-amber-300">Pending Approval</div>
            <div className="text-[13px] text-amber-700 dark:text-amber-400">Complete your profile to get approved faster. Students can&apos;t see you yet.</div>
          </div>
        </div>
      )}

      {/* Bento Grid */}
      <div className="bento-grid">

        {/* Stats */}
        {[
          { value: services.length, label: 'Services', icon: Star, color: '#3b82f6', bg: 'bg-[#eff6ff] dark:bg-blue-500/15' },
          { value: openSlots, label: 'Open Slots', icon: Calendar, color: '#3b82f6', bg: 'bg-[#eff6ff] dark:bg-blue-500/15' },
          { value: pendingBookings.length, label: 'Pending', icon: Clock, color: '#f59e0b', bg: 'bg-[#fffbeb] dark:bg-amber-500/15' },
          { value: `₹${earnings.toLocaleString()}`, label: 'Earnings', icon: IndianRupee, color: '#22c55e', bg: 'bg-[#f0fdf4] dark:bg-green-500/15' },
        ].map((s, i) => (
          <div key={i} className="bento-card col-3 stat-v2">
            <div className={`stat-v2-icon ${s.bg}`}>
              <s.icon size={22} color={s.color} strokeWidth={1.8} />
            </div>
            <div>
              <div className="stat-v2-value"><CountUp value={s.value} /></div>
              <div className="stat-v2-label">{s.label}</div>
            </div>
          </div>
        ))}

        {/* Services & Availability Cards */}
        <Link href="/interviewer/services" className="action-card col-6" style={{ padding: 28, gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div className="action-card-icon bg-[#eff6ff] dark:bg-blue-500/15" style={{ width: 48, height: 48, borderRadius: 14 }}>
              <Star size={22} color="#3b82f6" strokeWidth={1.8} />
            </div>
            <ArrowUpRight size={18} className="text-slate-300 dark:text-slate-600" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase mb-1.5">Your Services</div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mb-1.5">
              {services.length ? `${services.length} active session${services.length > 1 ? 's' : ''}` : 'No services yet'}
            </div>
            <div className="text-[13.5px] text-muted-foreground leading-relaxed">
              {services.length ? 'Visible to students on the booking page. Edit pricing anytime.' : 'Define interview types, duration, and pricing to start accepting bookings.'}
            </div>
          </div>
        </Link>

        <Link href="/interviewer/slots" className="action-card col-6" style={{ padding: 28, gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div className="action-card-icon bg-[#eff6ff] dark:bg-blue-500/15" style={{ width: 48, height: 48, borderRadius: 14 }}>
              <Calendar size={22} color="#3b82f6" strokeWidth={1.8} />
            </div>
            <ArrowUpRight size={18} className="text-slate-300 dark:text-slate-600" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase mb-1.5">Availability</div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-slate-100 mb-1.5">
              {openSlots ? `${openSlots} open slot${openSlots !== 1 ? 's' : ''}` : 'No slots published'}
            </div>
            <div className="text-[13.5px] text-muted-foreground leading-relaxed">
              {openSlots ? 'Students can book these times. Manage or add more slots.' : 'Publish time slots so students can book sessions with you.'}
            </div>
          </div>
        </Link>

        {/* Pending Bookings */}
        <div className="bento-card col-7 no-hover" style={{ padding: 0 }}>
          <div style={{ padding: '20px 24px' }}>
            <div className="section-header" style={{ marginBottom: 0 }}>
              <div className="section-title"><Users size={16} color="#f59e0b" /> Pending Bookings</div>
              <Link href="/interviewer/bookings" className="section-link">View all <ArrowUpRight size={13} /></Link>
            </div>
          </div>
          {pendingBookings.length === 0 ? (
            <EmptyState compact icon={Calendar} title="No pending bookings" description="New bookings will appear here for confirmation." />
          ) : (
            <div>
              {pendingBookings.slice(0, 4).map((b, i) => (
                <div key={b._id || i} className="list-item" style={{ padding: '14px 24px' }}>
                  <div className="w-10 h-10 rounded-xl bg-[#fffbeb] dark:bg-amber-500/15 flex items-center justify-center shrink-0">
                    <Users size={16} color="#f59e0b" strokeWidth={2} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{b.student?.name || 'Student'}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{b.date} at {b.startTime} · {b.service?.type || 'Session'}</div>
                  </div>
                  <span className="tag bg-[#fffbeb] dark:bg-amber-500/15 text-caution border border-amber-200 dark:border-amber-500/30">Paid</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Setup Checklist */}
        <div className="bento-card col-5 no-hover">
          <div className="section-header">
            <div className="section-title"><Sparkles size={16} color="#a855f7" /> Setup Progress</div>
            <div className="progress-ring" style={{ background: `conic-gradient(var(--meter-blue) ${progress * 3.6}deg, var(--progress-track, #e2e8f0) 0deg)` }}>
              <div className="progress-ring-inner" style={{ color: 'var(--meter-blue)' }}>{completedSteps}/{steps.length}</div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            {steps.map((item, index) => (
              <div key={item.label} className={`flex items-center gap-3 p-3 px-3.5 rounded-xl border-[1.5px] ${item.done ? 'bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20' : 'bg-slate-50 dark:bg-white/5 border-slate-100 dark:border-white/5'}`}>
                <div className={`w-[26px] h-[26px] rounded-lg flex items-center justify-center shrink-0 ${item.done ? 'bg-blue-500' : 'bg-slate-200 dark:bg-slate-700'}`}>
                  {item.done
                    ? <svg width="12" height="12" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>
                    : <span className="text-[10px] font-bold text-muted-foreground">{index + 1}</span>}
                </div>
                <span className={`text-[13px] flex-1 ${item.done ? 'font-medium text-muted-foreground line-through' : 'font-semibold text-slate-700 dark:text-slate-200'}`}>{item.label}</span>
                {!item.done && item.href && (
                  <Link href={item.href} className="text-xs text-info-strong font-semibold no-underline">Go →</Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
