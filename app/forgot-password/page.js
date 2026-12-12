'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { Mail, CheckCircle2, AlertTriangle, ArrowRight, ArrowLeft, Sparkles } from 'lucide-react';

// --- SAMPLE PORTRAIT AVATARS & CLIENT TESTIMONIALS ---
const sampleTestimonials = [
  {
    avatarSrc: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&q=80",
    name: "Sarah Chen",
    handle: "@sarahdigital",
    text: "PrepEdge helped me pass my system design mock round effortlessly! The AI feedback was incredibly spot-on."
  },
  {
    avatarSrc: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&q=80",
    name: "Marcus Johnson",
    handle: "@marcustech",
    text: "The mock interview simulator is insanely realistic. Prepped with LLaMA & landed my dream role at Google!"
  },
  {
    avatarSrc: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&q=80",
    name: "David Martinez",
    handle: "@davidcreates",
    text: "ATS Resume Analysis got me 5 callbacks in 2 weeks. The study plan is exactly what I needed."
  },
];

// --- SUB-COMPONENTS ---
const GlassInputWrapper = ({ children }) => (
  <div className="rounded-2xl border border-border/80 bg-slate-900/[0.03] dark:bg-white/[0.04] backdrop-blur-sm transition-all focus-within:border-brand/70 focus-within:bg-brand/5 dark:focus-within:bg-brand/10">
    {children}
  </div>
);

const TestimonialCard = ({ testimonial, delay }) => (
  <div className={`animate-testimonial ${delay} flex items-start gap-3 rounded-3xl bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border border-border/40 dark:border-white/10 p-5 w-64 shadow-elevated`}>
    <img src={testimonial.avatarSrc} className="h-10 w-10 object-cover rounded-2xl border border-border/30 dark:border-white/10 shrink-0" alt="avatar" />
    <div className="text-[12px] leading-snug">
      <p className="flex items-center gap-1 font-bold text-slate-800 dark:text-slate-100">{testimonial.name}</p>
      <p className="text-slate-400 dark:text-zinc-500 font-medium">{testimonial.handle}</p>
      <p className="mt-1 text-slate-600 dark:text-zinc-300 font-medium leading-relaxed">{testimonial.text}</p>
    </div>
  </div>
);

function ForgotForm() {
  const [email, setEmail] = useState('');
  const [loading, setLoad] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return setError('Email address is required.');
    setLoad(true);
    setError('');
    try {
      const res = await fetch('/api/auth/forgot-password', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify({ email }) 
      });
      const d = await res.json();
      if (!d.success) {
        setError(d.message || 'Verification failed.');
        return;
      }
      setSent(true);
    } catch { 
      setError('Connection error. Please try again.'); 
    } finally { 
      setLoad(false); 
    }
  };

  if (!mounted) {
    return <div className="w-full min-h-screen bg-transparent" />;
  }

  return (
    <div className="h-[100dvh] max-h-[100dvh] w-full flex flex-col md:flex-row bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-white transition-colors duration-300 overflow-hidden">
      
      {/* LEFT COLUMN: FORGOT PASSWORD FORM */}
      <section className="flex-1 flex items-center justify-center p-5 md:p-10 relative z-10 overflow-y-auto md:overflow-y-hidden no-scrollbar">
        
        {/* Glow Effects */}
        <div className="absolute top-[-10%] right-[-5%] w-80 h-80 rounded-full bg-brand/5 dark:bg-brand/10 filter blur-3xl pointer-events-none" />
        <div className="absolute bottom-[-10%] left-[-5%] w-72 h-72 rounded-full bg-[#a78bfa]/5 dark:bg-[#a78bfa]/10 filter blur-3xl pointer-events-none" />
        
        <div className="w-full max-w-md">
          <div className="flex flex-col gap-5">
            
            {/* Header Brand Logo */}
            <div className="animate-element animate-delay-100 flex items-center justify-between">
              <Link href="/" className="flex items-center gap-3">
                <img
                  src="/logo-active.png?v=21"
                  alt="PrepEdge Logo"
                  className="w-10 h-10 object-contain flex-shrink-0 translate-y-[-2px] logo-dark-fix transition-all duration-300"
                />
                <span className="text-[19px] font-extrabold tracking-tight text-slate-900 dark:text-white font-clash">
                  PrepEdge
                </span>
              </Link>
            </div>

            {!sent ? (
              <>
                {/* Title & Description */}
                <div className="space-y-2">
                  <h1 className="animate-element animate-delay-200 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-clash leading-tight">
                    Forgot <span className="text-gradient">password?</span>
                  </h1>
                  <p className="animate-element animate-delay-300 text-sm text-slate-500 dark:text-zinc-400">
                    Enter your email address and we&apos;ll send you a password reset link.
                  </p>
                </div>

                {/* Error Alert */}
                {error && (
                  <div className="flex items-center gap-2.5 bg-red-500/10 border border-red-500/20 text-red-500 text-sm rounded-xl px-4 py-3 font-medium animate-element">
                    <AlertTriangle className="h-4.5 w-4.5 shrink-0" />
                    {error}
                  </div>
                )}

                {/* Email Form */}
                <form onSubmit={submit} className="space-y-4">
                  <div className="animate-element animate-delay-400">
                    <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2 pl-0.5">
                      Email Address
                    </label>
                    <GlassInputWrapper>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full bg-transparent text-sm p-3.5 rounded-2xl focus:outline-none text-slate-800 dark:text-white font-semibold"
                      />
                    </GlassInputWrapper>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="animate-element animate-delay-500 w-full h-12 flex items-center justify-center gap-2 rounded-2xl bg-brand hover:bg-blue-600 text-white font-bold text-[14.5px] transition-all shadow-lg hover:shadow-blue-500/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed mt-2 pt-0.5"
                  >
                    {loading ? 'Sending Link…' : 'Send Reset Link'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="text-center py-6 animate-element space-y-6">
                
                {/* Success Badge */}
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto border border-emerald-500/20 shadow-glow animate-bounce-drop">
                  <CheckCircle2 className="h-8 w-8 stroke-[2.5]" />
                </div>

                <div className="space-y-2">
                  <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-clash leading-tight">
                    Check your <span className="text-gradient">inbox</span>!
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed font-medium">
                    If an account exists for <strong className="text-brand">{email}</strong>, we sent a password reset link to your email address.
                  </p>
                </div>

                <Link
                  href="/login"
                  className="inline-flex items-center justify-center rounded-2xl bg-brand hover:bg-blue-600 text-white font-bold px-8 py-3.5 transition-all shadow-lg hover:shadow-blue-500/20 text-sm cursor-pointer w-full"
                >
                  Back to Login
                </Link>
              </div>
            )}
            
            {/* Elegant Back Navigation Arrow - only shown when form is active to prevent redundancy */}
            {!sent && (
              <div className="text-center animate-element animate-delay-700">
                <Link
                  href="/login"
                  className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-white inline-flex items-center gap-1.5 transition-colors uppercase tracking-wider"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to login
                </Link>
              </div>
            )}

          </div>
        </div>
      </section>

      {/* RIGHT COLUMN: HERO IMAGE + TESTIMONIALS */}
      <section className="hidden md:block flex-1 relative p-4 z-10 h-full">
        {/* Glowing visual backdrop */}
        <div 
          className="animate-slide-right animate-delay-300 absolute inset-4 rounded-[32px] bg-cover bg-center border border-border dark:border-white/10 overflow-hidden shadow-elevated"
          style={{ 
            backgroundImage: `url("https://images.unsplash.com/photo-1642615835477-d303d7dc9ee9?w=2160&q=80")` 
          }}
        >
          {/* Overlay to give contrast and premium design feel */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent opacity-80" />
        </div>

        {/* Floating Testimonials Cards */}
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex gap-4 px-8 w-full justify-center">
          <TestimonialCard testimonial={sampleTestimonials[0]} delay="animate-delay-1000" />
          <div className="hidden lg:flex">
            <TestimonialCard testimonial={sampleTestimonials[1]} delay="animate-delay-1200" />
          </div>
          <div className="hidden xl:flex">
            <TestimonialCard testimonial={sampleTestimonials[2]} delay="animate-delay-1400" />
          </div>
        </div>
      </section>

    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="w-full min-h-screen bg-slate-50 dark:bg-neutral-950 flex items-center justify-center text-slate-400">Loading...</div>}>
      <ForgotForm />
    </Suspense>
  );
}
