'use client';
import { useState, useEffect } from 'react';
import { ErrorCard } from '@/components/ui/error-card';
import { Card } from '@/components/ui/PrepCard';
import { Pill } from '@/components/ui/Pill';
import { GradientButton } from '@/components/ui/GradientButton';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Video, Clock, MessageSquare, AlertCircle, XCircle, Star, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';

const STATUS_VARIANT = {
  pending_payment: 'warning',
  paid: 'info',
  confirmed: 'success',
  completed: 'muted',
  cancelled: 'danger',
  refunded: 'muted',
};

const STATUS_LABEL = {
  pending_payment: 'Pending Payment',
  paid: 'Paid',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export default function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [ratingModal, setRatingModal] = useState({
    isOpen: false,
    bookingId: null,
    rating: 5,
    hoverRating: 0,
    submitting: false
  });

  const openRatingModal = (bookingId) => {
    setRatingModal({
      isOpen: true,
      bookingId,
      rating: 5,
      hoverRating: 0,
      submitting: false
    });
  };

  const submitRating = async () => {
    if (ratingModal.submitting) return;
    setRatingModal(prev => ({ ...prev, submitting: true }));
    try {
      const res = await fetch('/api/bookings/rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: ratingModal.bookingId,
          rating: ratingModal.rating
        })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message || 'Rating submitted!');
        setBookings(prev => prev.map(b => {
          if (b._id === ratingModal.bookingId) {
            return { ...b, rating: ratingModal.rating };
          }
          return b;
        }));
        setRatingModal(prev => ({ ...prev, isOpen: false }));
      } else {
        toast.error(data.message || 'Failed to submit rating');
      }
    } catch {
      toast.error('Failed to submit rating');
    } finally {
      setRatingModal(prev => ({ ...prev, submitting: false }));
    }
  };

  const load = () => {
    setLoading(true);
    fetch('/api/bookings/mine', { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (d.success) setBookings(d.bookings || []);
      })
      .catch(() => setError('Failed to load bookings.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const getMentorsColor = (name) => {
    const colors = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#a855f7', '#0ea5e9'];
    let sum = 0;
    for (let i = 0; i < (name || '').length; i++) {
      sum += name.charCodeAt(i);
    }
    return colors[sum % colors.length];
  };

  if (error) return <ErrorCard message={error} onRetry={() => { setError(null); load(); }} />;
  
  if (loading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[260px] gap-3">
        <div style={{ width: 36, height: 36, border: '3px solid rgba(59, 130, 246, 0.1)', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }}/>
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p className="text-slate-400 text-sm">Loading your bookings...</p>
      </div>
    );
  }

  // Split bookings dynamically into Upcoming vs Past
  const upcoming = bookings.filter(b => b.status === 'paid' || b.status === 'confirmed' || b.status === 'pending_payment');
  const past = bookings.filter(b => b.status === 'completed' || b.status === 'cancelled' || b.status === 'refunded');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
            My <span className="gradient-text">Bookings</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Manage your scheduled coaching sessions and view evaluation feedback.
          </p>
        </div>

        {bookings.length > 0 && (
          <Link href="/dashboard/book" passHref>
            <GradientButton size="sm" className="font-bold shadow-md shadow-blue-500/10">
              Book a Session
            </GradientButton>
          </Link>
        )}
      </div>

      {bookings.length === 0 ? (
        <Card className="py-16 text-center space-y-5">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center border border-slate-100 dark:border-slate-850">
              <Calendar className="w-6 h-6 text-slate-400" />
            </div>
          </div>
          <h3 className="font-extrabold text-slate-900 dark:text-white">No bookings yet</h3>
          <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold max-w-xs mx-auto">
            Book a 1:1 session with an expert HR manager or senior software engineer to level up.
          </p>
          <div className="pt-2">
            <Link href="/dashboard/book" passHref>
              <GradientButton size="md" className="mx-auto font-bold shadow-md shadow-blue-500/10">
                Book a Session →
              </GradientButton>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-8">
          {/* Upcoming Sessions */}
          {upcoming.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#0f172a] dark:text-white flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                Upcoming Sessions
              </h2>
              <div className="space-y-3">
                {upcoming.map((b) => {
                  const initials = b.interviewer?.name?.split(' ').map(n => n.charAt(0)).join('').toUpperCase().slice(0, 2) || 'CO';
                  const mentorColor = getMentorsColor(b.interviewer?.name);
                  const variant = STATUS_VARIANT[b.status] || 'info';
                  const label = STATUS_LABEL[b.status] || 'Paid';
                  
                  return (
                    <Card key={b._id} hover className="flex items-center gap-4 p-4 md:p-5 flex-wrap md:flex-nowrap">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-sm"
                        style={{ background: mentorColor }}
                      >
                        {initials}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                          <h3 className="text-[15px] font-bold text-[#0f172a] dark:text-white truncate">
                            {b.service?.type || 'Mentorship Session'}
                          </h3>
                          <Pill variant={variant}>{label}</Pill>
                        </div>
                        <p className="text-[13px] text-[#475569] dark:text-slate-400 font-semibold truncate">
                          with <span className="gradient-text font-bold">{b.interviewer?.name}</span> · {b.interviewer?.currentCompany}
                        </p>
                        <div className="flex items-center gap-4 mt-1.5 text-[12px] text-[#94a3b8] flex-wrap font-semibold">
                          <span className="flex items-center gap-1">
                            <Calendar size={12} /> {b.date}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock size={12} /> {b.startTime} · {b.service?.duration || '—'} min
                          </span>
                        </div>
                      </div>

                      <div className="flex gap-2 w-full md:w-auto shrink-0 md:justify-end">
                        {b.meetingLink ? (
                          <a
                            href={b.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="gradient-btn px-4 py-2 rounded-xl text-xs font-bold text-white text-decoration-none inline-flex items-center gap-1.5 shadow-md shadow-blue-500/10"
                          >
                            <Video size={13} /> Join
                          </a>
                        ) : (
                          <span className="text-[11px] font-bold text-[#94a3b8] px-3 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl">
                            Link Pending
                          </span>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* Past Sessions */}
          {past.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-[#0f172a] dark:text-white">Past Sessions</h2>
              <div className="space-y-3">
                {past.map((b) => {
                  const initials = b.interviewer?.name?.split(' ').map(n => n.charAt(0)).join('').toUpperCase().slice(0, 2) || 'CO';
                  const mentorColor = getMentorsColor(b.interviewer?.name);
                  const variant = STATUS_VARIANT[b.status] || 'info';
                  const label = STATUS_LABEL[b.status] || 'Completed';

                  return (
                    <Card
                      key={b._id}
                      hover
                      className={`flex flex-col gap-3 p-4 md:p-5 ${b.status === 'cancelled' ? 'opacity-60' : ''}`}
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-sm"
                          style={{ background: mentorColor }}
                        >
                          {initials}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h3 className="text-[15px] font-bold text-[#0f172a] dark:text-white truncate">
                              {b.service?.type || 'Mentorship Session'}
                            </h3>
                            <Pill variant={variant}>{label}</Pill>
                          </div>
                          <p className="text-[13px] text-[#475569] dark:text-slate-400 font-semibold truncate">
                            with <span className="gradient-text font-bold">{b.interviewer?.name}</span> · {b.interviewer?.currentCompany}
                          </p>
                          <div className="flex items-center gap-4 mt-1.5 text-[12px] text-[#94a3b8] flex-wrap font-semibold">
                            <span className="flex items-center gap-1">
                              <Calendar size={12} /> {b.date}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock size={12} /> {b.startTime}
                            </span>
                          </div>
                        </div>
                      </div>

                      {b.interviewerNotes && (
                        <div className="mt-2 flex items-start gap-1.5 text-[12px] text-[#475569] dark:text-slate-300 italic p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800">
                          <MessageSquare size={13} className="mt-0.5 flex-shrink-0 text-[#94a3b8]" />
                          <div>
                            <strong className="text-[#0f172a] dark:text-white block not-italic font-bold mb-0.5">Note from coach:</strong>
                            {b.interviewerNotes}
                          </div>
                        </div>
                      )}

                      {b.status === 'completed' && (
                        <div className="mt-1 flex items-center justify-between border-t border-slate-100 dark:border-slate-800/60 pt-3 flex-wrap gap-2">
                          {b.rating && b.rating > 0 ? (
                            <div className="flex items-center gap-1">
                              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">Your Rating:</span>
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  size={13}
                                  className={cn(
                                    star <= b.rating
                                      ? "text-amber-400 fill-amber-400"
                                      : "text-slate-200 dark:text-slate-700"
                                  )}
                                />
                              ))}
                            </div>
                          ) : (
                            <div className="flex items-center justify-between w-full">
                              <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 italic">Not rated yet</span>
                              <button
                                onClick={() => openRatingModal(b._id)}
                                className="px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold transition-all shadow-sm"
                              >
                                Rate Session
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* Rating Modal */}
      <AnimatePresence>
        {ratingModal.isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/50 rounded-2xl p-6 shadow-2xl relative"
            >
              <button
                onClick={() => setRatingModal(prev => ({ ...prev, isOpen: false }))}
                className="absolute right-4 top-4 p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X size={16} />
              </button>
              
              <div className="flex flex-col items-center text-center">
                <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-950/20 text-amber-500 flex items-center justify-center mb-4">
                  <Star size={24} className="fill-amber-500 text-amber-500" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">Rate Your Session</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-5 font-semibold">
                  How was your mock interview experience with the coach?
                </p>
                
                {/* Interactive Star Selector */}
                <div className="flex gap-2.5 mb-6">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = ratingModal.hoverRating ? star <= ratingModal.hoverRating : star <= ratingModal.rating;
                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setRatingModal(prev => ({ ...prev, hoverRating: star }))}
                        onMouseLeave={() => setRatingModal(prev => ({ ...prev, hoverRating: 0 }))}
                        onClick={() => setRatingModal(prev => ({ ...prev, rating: star }))}
                        className="text-slate-200 dark:text-slate-850 hover:scale-110 transition-transform focus:outline-none"
                      >
                        <Star
                          size={32}
                          className={cn(
                            "transition-colors",
                            active ? "text-amber-400 fill-amber-400" : "text-slate-200 dark:text-slate-700"
                          )}
                        />
                      </button>
                    );
                  })}
                </div>
                
                <div className="flex gap-3 w-full">
                  <button
                    onClick={() => setRatingModal(prev => ({ ...prev, isOpen: false }))}
                    disabled={ratingModal.submitting}
                    className="flex-1 py-2.5 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={submitRating}
                    disabled={ratingModal.submitting}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-750 text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow disabled:opacity-50"
                  >
                    {ratingModal.submitting ? 'Submitting...' : 'Submit Rating'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
