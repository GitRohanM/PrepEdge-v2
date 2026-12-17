'use client';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { useState } from 'react';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Pill } from '@/components/ui/Pill';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Clock, Timer, CircleDollarSign, Check, Video, MessageSquare, AlertCircle, FileText, Sparkles } from 'lucide-react';

const STATUS_CONFIG = {
  pending_payment: { variant: 'warning', label: 'Pending Payment', icon: AlertCircle },
  paid: { variant: 'info', label: 'Paid — Awaiting Confirm', icon: Sparkles },
  confirmed: { variant: 'success', label: 'Confirmed', icon: Check },
  completed: { variant: 'neutral', label: 'Completed', icon: Check },
  cancelled: { variant: 'danger', label: 'Cancelled', icon: X => <X className="text-negative" /> }
};

export default function InterviewerBookingsPage() {
  const { items: bookings, setItems: setBookings, loading, failed, retry } = useWorkspaceList('/api/bookings/mine', 'bookings');
  const [updating, setUpdating] = useState('');


  const updateBookingStatus = async (id, payload) => {
    setUpdating(id);
    try {
      const res = await fetch('/api/bookings/mine', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...payload })
      });
      const data = await res.json();
      if (data.success) {
        setBookings(b => b.map(x => x._id === id ? data.booking : x));
      }
    } finally {
      setUpdating('');
    }
  };

  if (failed) return <ErrorCard message="We couldn’t load your bookings." onRetry={retry} />;
  if (loading) return <SkeletonCard label="Loading bookings" />;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-[860px] space-y-6"
    >
      <div>
        <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
          Session <span className="gradient-text">Bookings</span> 📅
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Review, confirm, and manage your upcoming and past mentorship bookings.
        </p>
      </div>

      {bookings.length === 0 ? (
        <EmptyState icon={Calendar} title="No bookings yet" description="Sessions will appear here when students book a time." />
      ) : (
        <div className="space-y-6">
          {bookings.map(b => {
            const st = STATUS_CONFIG[b.status] || STATUS_CONFIG.paid;
            const StatusIcon = st.icon;

            return (
              <Card key={b._id} className="p-6 space-y-6 shadow-elevated relative overflow-hidden">
                {/* Visual Accent Bar */}
                <div 
                  className="absolute left-0 top-0 bottom-0 w-1" 
                  style={{
                    background: b.status === 'confirmed' 
                      ? 'linear-gradient(to bottom, #10b981, #059669)'
                      : b.status === 'completed'
                      ? 'linear-gradient(to bottom, #64748b, #475569)'
                      : 'linear-gradient(to bottom, #3b82f6, #8b5cf6)'
                  }}
                />

                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-extrabold text-lg text-slate-900 dark:text-white leading-tight">
                      {b.service?.type || 'Mentorship Session'}
                    </h3>
                    <p className="text-[13px] text-muted-foreground font-semibold">
                      Student:{' '}
                      <span className="text-[#0f172a] dark:text-slate-200 font-bold">{b.student?.name}</span>
                      {b.student?.email && (
                        <span className="text-muted-foreground font-medium">
                          {' '}({b.student.email})
                        </span>
                      )}
                    </p>
                  </div>
                  <Pill 
                    variant={st.variant} 
                    className="px-3 py-1 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5 self-start"
                  >
                    <StatusIcon size={12} />
                    {st.label}
                  </Pill>
                </div>

                {/* Booking Grid Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                  {[
                    { label: 'Date', value: b.date, icon: <Calendar size={14} className="text-info-strong" /> },
                    { label: 'Time', value: b.startTime, icon: <Clock size={14} className="text-brand" /> },
                    { label: 'Duration', value: `${b.service?.duration || '—'} min`, icon: <Timer size={14} className="text-[#10b981]" /> },
                    { label: 'Earned', value: `₹${b.amount}`, icon: <CircleDollarSign size={14} className="text-[#f59e0b]" /> }
                  ].map((stat) => (
                    <div 
                      key={stat.label} 
                      className="bg-slate-50/50 dark:bg-slate-900/40 rounded-xl p-3.5 border border-slate-100 dark:border-slate-800/60 flex items-center gap-3.5 shadow-sm"
                    >
                      <div className="p-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-100 dark:border-slate-800 shadow-sm shrink-0">
                        {stat.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">
                          {stat.label}
                        </div>
                        <div className="font-extrabold text-[#0f172a] dark:text-white text-[13.5px] truncate mt-0.5">
                          {stat.value}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Student Notes */}
                {b.studentNotes && (
                  <div className="p-4 bg-slate-50/60 dark:bg-slate-900/30 rounded-xl text-[13px] leading-relaxed text-slate-600 dark:text-muted-foreground border border-slate-100 dark:border-slate-800/40 flex items-start gap-2.5">
                    <FileText size={15} className="text-muted-foreground shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-slate-900 dark:text-slate-200">Student notes:</strong> {b.studentNotes}
                    </div>
                  </div>
                )}

                {/* Action forms */}
                {(b.status === 'paid' || b.status === 'confirmed') && (
                  <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3.5 flex-wrap">
                      {b.status === 'paid' && (
                        <GradientButton
                          onClick={() => updateBookingStatus(b._id, { status: 'confirmed' })}
                          disabled={updating === b._id}
                          className="h-10 px-5 shadow-md shadow-blue-500/10 font-bold text-xs gap-1.5"
                        >
                          <Check size={14} strokeWidth={2.5} />
                          {updating === b._id ? 'Updating...' : 'Confirm Booking'}
                        </GradientButton>
                      )}
                      {b.status === 'confirmed' && (
                        <button
                          onClick={() => updateBookingStatus(b._id, { status: 'completed' })}
                          disabled={updating === b._id}
                          className="px-5 h-10 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/15 text-positive border border-emerald-500/20 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 hover:scale-[1.02]"
                        >
                          <Check size={14} strokeWidth={2.5} />
                          Mark as Completed
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor={'meeting-link-' + b._id} className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                          <Video size={13} className="text-info-strong" /> Meeting Link (Google Meet / Zoom)
                        </Label>
                        <Input id={'meeting-link-' + b._id}
                          defaultValue={b.meetingLink}
                          placeholder="https://meet.google.com/..."
                          className="rounded-xl font-semibold text-sm"
                          onBlur={e => {
                            if (e.target.value !== b.meetingLink) {
                              updateBookingStatus(b._id, { meetingLink: e.target.value });
                            }
                          }}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={'note-for-student-' + b._id} className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                          <MessageSquare size={13} className="text-brand" /> Note for student
                        </Label>
                        <Textarea id={'note-for-student-' + b._id}
                          defaultValue={b.interviewerNotes}
                          placeholder="Provide prep tips, resources, or links..."
                          className="min-h-[42px] rounded-xl font-semibold text-xs py-2"
                          onBlur={e => {
                            if (e.target.value !== b.interviewerNotes) {
                              updateBookingStatus(b._id, { interviewerNotes: e.target.value });
                            }
                          }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
