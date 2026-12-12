'use client';
import { useState, useEffect } from 'react';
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
  cancelled: { variant: 'danger', label: 'Cancelled', icon: X => <X className="text-red-500" /> }
};

export default function InterviewerBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState('');

  useEffect(() => {
    fetch('/api/bookings/mine', { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (d.success) setBookings(d.bookings);
        setLoading(false);
      });
  }, []);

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

  if (loading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[260px] gap-3">
        <div style={{ width: 36, height: 36, border: '3px solid rgba(59, 130, 246, 0.1)', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p className="text-slate-400 text-sm">Loading bookings...</p>
      </div>
    );
  }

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
        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
          Review, confirm, and manage your upcoming and past mentorship bookings.
        </p>
      </div>

      {bookings.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-slate-200 dark:border-white/10 bg-transparent">
          <div className="w-14 h-14 rounded-full bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400 flex items-center justify-center text-2xl mb-4 shadow-sm">
            📅
          </div>
          <h3 className="font-extrabold text-slate-900 dark:text-slate-100 text-base mb-1.5">No bookings yet</h3>
          <p className="text-slate-500 dark:text-slate-400 text-xs max-w-xs leading-relaxed">
            Your active and past sessions will be displayed here once a student books a session on your profile.
          </p>
        </Card>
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
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 font-semibold">
                      Student:{' '}
                      <span className="text-[#0f172a] dark:text-slate-200 font-bold">{b.student?.name}</span>
                      {b.student?.email && (
                        <span className="text-slate-400 dark:text-slate-500 font-medium">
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
                    { label: 'Date', value: b.date, icon: <Calendar size={14} className="text-[#3b82f6]" /> },
                    { label: 'Time', value: b.startTime, icon: <Clock size={14} className="text-[#a855f7]" /> },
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
                        <div className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">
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
                  <div className="p-4 bg-slate-50/60 dark:bg-slate-900/30 rounded-xl text-[13px] leading-relaxed text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-800/40 flex items-start gap-2.5">
                    <FileText size={15} className="text-slate-400 shrink-0 mt-0.5" />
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
                          className="px-5 h-10 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 hover:scale-[1.02]"
                        >
                          <Check size={14} strokeWidth={2.5} />
                          Mark as Completed
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                          <Video size={13} className="text-[#3b82f6]" /> Meeting Link (Google Meet / Zoom)
                        </Label>
                        <Input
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
                        <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                          <MessageSquare size={13} className="text-[#a855f7]" /> Note for student
                        </Label>
                        <Textarea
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
