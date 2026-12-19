'use client';
import { formatBooking, formatDay, formatTime } from '@/lib/booking-time';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { Pill } from '@/components/ui/Pill';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Clock, UserCheck, Shield, ChevronLeft, Video, Star } from 'lucide-react';

const EXPERTISE = ['All', 'Frontend Developer', 'Backend Engineer', 'Full Stack Developer', 'Data Scientist', 'ML Engineer', 'DevOps Engineer', 'System Design', 'Product Manager'];

export default function BookSessionPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [failed, setFailed] = useState(false);
  const [interviewers, setInterviewers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState(null);
  const [services, setServices] = useState([]);
  const [slots, setSlots] = useState([]);
  const [pickedService, setPickedService] = useState(null);
  const [pickedSlot, setPickedSlot] = useState(null);
  const [notes, setNotes] = useState('');
  const [paying, setPaying] = useState(false);
  const [step, setStep] = useState('browse');

  const [attempt, setAttempt] = useState(0);
  const [slotState, setSlotState] = useState('idle');

  useEffect(() => {
    setLoading(true);
    setFailed(false);
    Promise.all([
      fetch('/api/users/me', { credentials: 'include' }).then(r => r.json()),
      fetch('/api/interviewers').then(r => r.json()),
    ])
      .then(([userData, interviewerData]) => {
        if (userData.success) setUser(userData.user);
        if (interviewerData.success && Array.isArray(interviewerData.interviewers)) {
          setInterviewers(interviewerData.interviewers);
        } else {
          setFailed(true);
        }
        setLoading(false);
      })
      .catch(() => { setFailed(true); setLoading(false); });
  }, [attempt]);

  const [slotAttempt, setSlotAttempt] = useState(0);

  const openInterviewer = (iv) => {
    setSelected(iv);
    setServices(iv.services || []);
    setPickedService(null);
    setPickedSlot(null);
    setSlots([]);
    setStep('detail');
    setSlotState('loading');
    setSlotAttempt(n => n + 1);
  };

  useEffect(() => {
    if (!selected || step !== 'detail') return;
    const controller = new AbortController();
    setSlotState('loading');
    fetch('/api/slots?interviewer=' + selected._id, { signal: controller.signal })
      .then(response => response.json())
      .then(data => {
        if (controller.signal.aborted) return;
        if (!data.success || !Array.isArray(data.slots)) throw new Error();
        setSlots(data.slots);
        setSlotState('ready');
      })
      .catch(() => { if (!controller.signal.aborted) setSlotState('error'); });
    return () => controller.abort();
  }, [selected, step, slotAttempt]);

  const startPayment = async () => {
    if (!pickedService || !pickedSlot) return;
    setPaying(true);
    try {
      const orderRes = await fetch('/api/razorpay/order', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: pickedService._id,
          slotId: pickedSlot._id,
          notes: {
            service: pickedService.type,
            interviewer: selected.name,
            student: user?.name || 'Student',
            studentEmail: user?.email || '',
            slot: `${pickedSlot.date} ${pickedSlot.startTime}`,
          },
        })
      });
      const orderData = await orderRes.json();
      if (!orderData.success) throw new Error(orderData.message || 'Unable to start payment');
      
      if (orderData.isMock) {
        const bookRes = await fetch('/api/bookings/create', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            serviceId: pickedService._id,
            slotId: pickedSlot._id,
            interviewerId: selected._id,
            date: pickedSlot.date,
            startTime: pickedSlot.startTime,
            razorpayOrderId: orderData.order.id,
            razorpayPaymentId: `pay_mock_${Date.now()}`,
            razorpaySignature: 'mock_signature',
            studentNotes: notes
          })
        });
        const bookData = await bookRes.json();
        if (bookData.success) {
          toast.success('Booking requested (demo)');
          setStep('success');
        } else {
          toast.error(`Booking failed: ${bookData.message}`);
          setPaying(false);
          if (selected?._id) openInterviewer(selected);
        }
        return;
      }

      await loadRazorPay();
      const options = {
        key: orderData.keyId,
        amount: orderData.order.amount,
        currency: 'INR',
        name: 'PrepEdge',
        description: `${pickedService.type} with ${selected.name}`,
        order_id: orderData.order.id,
        prefill: { name: user?.name || '', email: user?.email || '', contact: user?.phone || '' },
        notes: orderData.order.notes || {},
        readonly: { email: true, contact: true, name: false },
        theme: { color: '#3b82f6' },
        handler: async (response) => {
          const bookRes = await fetch('/api/bookings/create', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              serviceId: pickedService._id,
              slotId: pickedSlot._id,
              interviewerId: selected._id,
              date: pickedSlot.date,
              startTime: pickedSlot.startTime,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              studentNotes: notes
            })
          });
          const bookData = await bookRes.json();
          if (bookData.success) {
            toast.success('Booking requested. Awaiting interviewer confirmation.');
            setStep('success');
          } else {
            toast.error(`Booking failed: ${bookData.message}`);
            setPaying(false);
            if (selected?._id) openInterviewer(selected);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
        config: { display: { blocks: { primary: { name: 'Choose payment method', instruments: [{ method: 'upi' }, { method: 'card' }, { method: 'netbanking' }, { method: 'wallet' }] } }, sequence: ['block.primary'], preferences: { show_default_blocks: false } } },
      };
      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', () => {
        setPaying(false);
        toast.error('Payment failed. Please try again.');
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message);
      setPaying(false);
    }
  };

  const loadRazorPay = () => new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Unable to load Razorpay checkout'));
    document.body.appendChild(s);
  });

  const filtered = filter === 'All' ? interviewers : interviewers.filter(iv => iv.expertise === filter);
  const slotsByDate = slots.reduce((acc, s) => {
    if (!acc[s.date]) acc[s.date] = [];
    acc[s.date].push(s);
    return acc;
  }, {});

  const getMentorsColor = (name) => {
    const colors = ['var(--avatar-warm)', 'var(--avatar-fill)', 'var(--avatar-cool)'];
    let sum = 0;
    for (let i = 0; i < (name || '').length; i++) {
      sum += name.charCodeAt(i);
    }
    return colors[sum % colors.length];
  };

  /* Success Confirmation Screen */
  if (step === 'success') {
    return (
      <div className="p-6 sm:p-8 max-w-lg mx-auto">
        <Card className="py-12 text-center space-y-6">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-full bg-emerald-50 dark:bg-emerald-950/20 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/35">
              <svg width="32" height="32" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">Booking requested</h2>
          <p className="text-muted-foreground text-sm leading-relaxed max-w-sm mx-auto font-semibold">
            Your session with <span className="gradient-text font-bold">{selected?.name}</span> has been requested for <strong className="text-slate-800 dark:text-white font-bold">{formatBooking(pickedSlot)} IST</strong>. Check My Bookings for confirmation.
          </p>
          <div className="flex gap-3 justify-center pt-2">
            <button
              onClick={() => {
                setStep('browse');
                setSelected(null);
              }}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all border border-transparent shadow-sm"
            >
              Book Another
            </button>
            <GradientButton onClick={() => router.push('/dashboard/bookings')} size="sm">
              View My Bookings →
            </GradientButton>
          </div>
        </Card>
      </div>
    );
  }

  /* Browse Mentors Screen */
  if (step === 'browse') {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
        className="space-y-6"
      >
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
            Book a <span className="gradient-text">Session</span>
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Connect with verified industry managers and senior engineers for 1:1 sessions.
          </p>
        </div>

        {/* Expertise Filter Chips */}
        <div className="flex gap-1.5 overflow-x-auto pb-2 -mb-2 flex-nowrap select-none">
          {EXPERTISE.map(e => (
            <button
              key={e}
              onClick={() => setFilter(e)}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-xs font-bold border-2 transition-all shadow-sm shrink-0",
                filter === e
                  ? "bg-violet-700 text-white border-violet-700"
                  : "bg-white dark:bg-slate-900 text-muted-foreground border-slate-150 dark:border-slate-800 hover:border-[#3b82f6]/40 hover:text-[#3b82f6] dark:text-muted-foreground"
              )}
            >
              {e}
            </button>
          ))}
        </div>

        {loading ? (
          <SkeletonCard label="Loading interviewers" />
        ) : failed ? (
          <ErrorCard message="We couldn’t load the interviewer list." onRetry={() => setAttempt(n => n + 1)} />
        ) : filtered.length === 0 ? (
          <EmptyState icon={UserCheck} title="No coaches available" description="Try another area of expertise or check again later." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filtered.map(iv => {
              const initials = iv.name?.split(' ').map(n => n.charAt(0)).join('').toUpperCase().slice(0, 2) || 'CO';
              const coachColor = getMentorsColor(iv.name);
              return (
                <Card
                  key={iv._id}
                  hover
                  onClick={() => openInterviewer(iv)}
                  className="cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start gap-4 mb-4">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-sm animate-badge-float"
                        style={{ background: coachColor }}
                      >
                        {initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-[15px] font-bold text-[#0f172a] dark:text-white truncate">
                          {iv.name}
                        </h3>
                        <p className="text-[13px] text-muted-foreground truncate">
                          {iv.currentCompany} · {iv.expertise}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <Star size={12} className="text-amber-400 fill-amber-400" />
                          <span className="text-[12px] font-semibold text-[#0f172a] dark:text-slate-200">
                            {iv.rating ? iv.rating.toFixed(1) : 'Not rated'}
                          </span>
                          <span className="text-[12px] text-muted-foreground font-medium">
                            {iv.yearsOfExperience != null && '· ' + iv.yearsOfExperience + ' yrs '}{iv.openSlotCount != null && '· ' + iv.openSlotCount + ' slots'}
                          </span>
                        </div>
                      </div>
                      {iv.minPrice && (
                        <span className="text-sm font-black text-info-strong flex-shrink-0">
                          ₹{iv.minPrice}
                        </span>
                      )}
                    </div>

                    {iv.interviewerBio && (
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed mb-4 font-semibold">
                        {iv.interviewerBio}
                      </p>
                    )}

                    {iv.services?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {iv.services.map(s => (
                          <span key={s._id} className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-muted-foreground">
                            {s.type}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 mt-4 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                    <span className={cn("font-bold flex items-center gap-1", iv.isApprovedInterviewer ? "text-positive" : "text-caution")}>
                      {iv.isApprovedInterviewer ? <UserCheck size={12} /> : null}
                      {iv.isApprovedInterviewer ? 'Verified Coach' : 'Onboarding'}
                    </span>
                    <GradientButton aria-label={'Book a session with ' + iv.name} size="sm" className="px-3.5 py-1.5 h-auto text-[11px] font-bold">
                      <Video size={11} className="mr-1 inline" /> Book
                    </GradientButton>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </motion.div>
    );
  }

  /* Coach detail & slots booking step */
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 max-w-4xl mx-auto"
    >
      <button
        onClick={() => {
          setStep('browse');
          setSelected(null);
        }}
        className="flex items-center gap-1.5 text-muted-foreground hover:text-slate-800 dark:hover:text-white text-xs font-bold transition-colors"
      >
        <ChevronLeft size={14} /> Back to Coach Board
      </button>

      <div className="grid grid-cols-12 gap-6">
        {/* Left Side: Coach Bio + Services */}
        <div className="col-span-12 lg:col-span-7 space-y-6">
          <Card>
            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <div
                className="w-16 h-16 rounded-xl flex items-center justify-center text-2xl font-extrabold text-white flex-shrink-0 shadow-sm"
                style={{ background: getMentorsColor(selected.name) }}
              >
                {selected.name?.charAt(0)?.toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">{selected.name}</h2>
                <div className="text-brand font-semibold text-sm mt-0.5">{selected.currentCompany}</div>
                <div className="text-muted-foreground text-xs mt-1.5 font-semibold">
                  {[selected.expertise, selected.yearsOfExperience != null && selected.yearsOfExperience + ' yrs', selected.city].filter(Boolean).join(' · ')}
                </div>
                {selected.linkedin && (
                  <a
                    href={selected.linkedin.startsWith('http') ? selected.linkedin : `https://${selected.linkedin}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-info-strong font-bold mt-2 inline-block hover:underline"
                  >
                    LinkedIn Profile →
                  </a>
                )}
              </div>
            </div>
            {selected.interviewerBio && (
              <p className="text-sm text-slate-600 dark:text-muted-foreground mt-4 leading-relaxed font-semibold">
                {selected.interviewerBio}
              </p>
            )}
          </Card>

          {/* Services Card */}
          <div>
            <h3 className="text-xs font-bold uppercase text-muted-foreground tracking-wider mb-2.5">Select a Service</h3>
            {services.length === 0 ? (
              <EmptyState compact title="No services listed yet" />
            ) : (
              <div className="space-y-3">
                {services.map(s => (
                  <button type="button"
                    aria-pressed={pickedService?._id === s._id}
                    key={s._id}
                    onClick={() => setPickedService(pickedService?._id === s._id ? null : s)}
                    className={cn(
                      "w-full text-left p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between gap-1.5 shadow-sm",
                      pickedService?._id === s._id
                        ? "border-[#3b82f6] bg-blue-500/5 dark:bg-[rgba(59,130,246,0.15)]"
                        : "border-slate-150 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-250 dark:hover:border-slate-700"
                    )}
                  >
                    <span className="flex justify-between items-start gap-2">
                      <span>
                        <span className={cn("block font-bold text-sm", pickedService?._id === s._id ? "text-info-strong" : "text-slate-800 dark:text-slate-200")}>
                          {s.type}
                        </span>
                        <span className="text-[11px] text-muted-foreground font-semibold mt-0.5 flex items-center gap-1">
                          <Clock size={11} /> {s.duration} min
                        </span>
                      </span>
                      <span className="text-lg font-black text-positive dark:text-emerald-500">₹{s.price}</span>
                    </span>
                    {s.description && (
                      <span className="text-xs text-muted-foreground mt-1 leading-relaxed font-semibold">
                        {s.description}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Available Slots */}
        <div className="col-span-12 lg:col-span-5">
          <h3 className="text-xs font-bold uppercase text-muted-foreground tracking-wider mb-2.5">Choose Slot</h3>
          {slotState === 'loading' ? (
            <SkeletonCard label="Loading slots" />
          ) : slotState === 'error' ? (
            <ErrorCard compact message="We couldn’t load this schedule." onRetry={() => setSlotAttempt(n => n + 1)} />
          ) : Object.keys(slotsByDate).length === 0 ? (
            <EmptyState compact icon={Calendar} title="No available slots" />
          ) : (
            <div className="space-y-4">
              {Object.entries(slotsByDate).map(([date, dateSlots]) => (
                <div key={date} className="space-y-2">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                    {formatDay(date)} · IST
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {dateSlots.map(sl => (
                      <button
                        key={sl._id}
                        aria-pressed={pickedSlot?._id === sl._id}
                        onClick={() => setPickedSlot(pickedSlot?._id === sl._id ? null : sl)}
                        className={cn(
                          "px-3.5 py-1.5 rounded-xl text-xs font-bold border-2 transition-all shadow-sm",
                          pickedSlot?._id === sl._id
                            ? "border-[#3b82f6] bg-[#eff6ff] dark:bg-[rgba(59,130,246,0.15)] text-info-strong"
                            : "border-slate-150 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-muted-foreground hover:border-slate-250 dark:hover:border-slate-750"
                        )}
                      >
                        {formatTime(sl.startTime)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Panel */}
      {pickedService && pickedSlot && (
        <Card className="border-blue-200/50 dark:border-slate-800 shadow-md">
          <div className="space-y-5">
            <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Confirm Booking</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                ['Service', pickedService.type],
                ['Date', formatDay(pickedSlot.date)],
                ['Time', formatTime(pickedSlot.startTime) + ' IST'],
                ['Duration', `${pickedService.duration} min`],
                ['Amount', `₹${pickedService.price}`],
                ['Coach', selected.name]
              ].map(([l, v]) => (
                <div key={l} className="bg-slate-50 dark:bg-slate-900 rounded-xl p-3 border border-slate-100 dark:border-slate-800/80">
                  <div className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">{l}</div>
                  <div className="font-bold text-xs text-slate-800 dark:text-slate-200 mt-0.5 truncate">{v}</div>
                </div>
              ))}
            </div>
            
            <div className="space-y-1.5">
              <label htmlFor="message-to-interviewer" className="text-xs font-bold uppercase text-muted-foreground tracking-wider block">Message to interviewer (optional)</label>
              <Textarea id="message-to-interviewer"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="What would you like to focus on during this session?"
                className="min-h-[70px] rounded-xl text-sm border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            
            {user && (
              <div className="rounded-2xl border border-slate-200/60 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/40 p-4 space-y-3">
                <div className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Payment Prefills</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-semibold text-slate-600 dark:text-muted-foreground">
                  <div>
                    <div className="text-muted-foreground text-[10px] mb-0.5">Name</div>
                    <div className="font-bold">{user.name || 'Student'}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-[10px] mb-0.5">Email</div>
                    <div className="font-bold break-all">{user.email || 'Not available'}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-[10px] mb-0.5">Phone</div>
                    <div className="font-bold">{user.phone || 'Add in profile for faster checkout'}</div>
                  </div>
                </div>
              </div>
            )}
            
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setPickedService(null);
                  setPickedSlot(null);
                }}
                className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold transition-all border border-transparent"
              >
                Clear
              </button>
              <GradientButton
                onClick={startPayment}
                disabled={paying}
                className="flex-[2] h-12 shadow-lg shadow-blue-500/10 text-sm font-bold"
              >
                {paying ? 'Processing...' : `Pay ₹${pickedService.price} with RazorPay →`}
              </GradientButton>
            </div>
            
            <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground font-semibold pt-1">
              <Shield size={13} className="text-info-strong animate-pulse" />
              Secured by RazorPay · Cards, UPI, NetBanking accepted
            </div>
          </div>
        </Card>
      )}
    </motion.div>
  );
}
