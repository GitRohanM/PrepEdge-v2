'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Eye, EyeOff, CheckCircle2, AlertTriangle, ArrowRight, Sparkles } from 'lucide-react';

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

// --- ICONS ---
const GoogleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 48 48">
    <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s12-5.373 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-2.641-.21-5.236-.611-7.743z" />
    <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
    <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
    <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C42.022 35.026 44 30.038 44 24c0-2.641-.21-5.236-.611-7.743z" />
  </svg>
);

const GitHubIcon = () => (
  <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24" className="text-slate-900 dark:text-white">
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
  </svg>
);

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

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [oAuth, setOAuth] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [showP, setShowP] = useState(false);
  const [unver, setUnver] = useState(false);
  const [resent, setResent] = useState(false);
  const [mounted, setMounted] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    setMounted(true);
    if (params.get('verified') === 'true') setOk('Email verified! You can now log in.');
    if (params.get('error') === 'oauth_failed') setErr('OAuth sign-in failed. Please try again.');
  }, [params]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(''); setUnver(false);
    try {
      const res = await fetch('/api/auth/login', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        credentials: 'include', 
        body: JSON.stringify(form) 
      });
      const d = await res.json();
      if (!d.success) {
        if (d.code === 'EMAIL_NOT_VERIFIED') setUnver(true);
        else setErr(d.message || 'Invalid credentials.');
        return;
      }
      localStorage.setItem('user', JSON.stringify(d.user));
      router.push(d.user?.isAdmin ? '/admin' : d.user?.accountType === 'interviewer' ? '/interviewer' : d.user?.accountType === 'company' ? '/company' : '/dashboard');
    } catch { 
      setErr('Connection error. Please try again.'); 
    } finally { 
      setBusy(false); 
    }
  };

  const resend = async () => {
    setResent(true);
    await fetch('/api/auth/resend-verification', { 
      method: 'POST', 
      headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify({ email: form.email }) 
    }).catch(() => {});
  };

  if (!mounted) {
    return <div className="w-full min-h-screen bg-transparent" />;
  }

  return (
    <div className="h-[100dvh] max-h-[100dvh] w-full flex flex-col md:flex-row bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-white transition-colors duration-300 overflow-hidden">
      
      {/* LEFT COLUMN: SIGN-IN FORM */}
      <section className="flex-1 flex items-center justify-center p-5 md:p-10 relative z-10 overflow-y-auto md:overflow-y-hidden no-scrollbar">
        
        {/* Glow Effects */}
        <div className="absolute top-[-10%] right-[-5%] w-80 h-80 rounded-full bg-brand/5 dark:bg-brand/10 filter blur-3xl pointer-events-none" />
        <div className="absolute bottom-[-10%] left-[-5%] w-72 h-72 rounded-full bg-[#a78bfa]/5 dark:bg-[#a78bfa]/10 filter blur-3xl pointer-events-none" />
        
        <div className="w-full max-w-md">
          <div className="flex flex-col gap-4">
            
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

            {/* Title & Description */}
            <div className="space-y-2">
              <h1 className="animate-element animate-delay-200 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-clash leading-tight">
                Welcome back to <span className="text-gradient">PrepEdge</span>
              </h1>
              <p className="animate-element animate-delay-300 text-sm text-slate-500 dark:text-zinc-400">
                Continue your career success journey with our AI-powered mock rounds.
              </p>
            </div>

            {/* Alerts */}
            {ok && (
              <div className="flex items-center gap-2.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-sm rounded-xl px-4 py-3 font-medium animate-element">
                <CheckCircle2 className="h-4.5 w-4.5 shrink-0" />
                {ok}
              </div>
            )}
            {err && (
              <div className="flex items-center gap-2.5 bg-red-500/10 border border-red-500/20 text-red-500 text-sm rounded-xl px-4 py-3 font-medium animate-element animate-delay-100">
                <AlertTriangle className="h-4.5 w-4.5 shrink-0" />
                {err}
              </div>
            )}
            {unver && (
              <div className="flex flex-col gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-500 text-sm rounded-xl px-4 py-3 font-medium animate-element animate-delay-100">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="h-4.5 w-4.5 shrink-0" />
                  <span>Email not verified yet.</span>
                </div>
                {!resent ? (
                  <button
                    type="button"
                    onClick={resend}
                    className="text-left text-xs font-bold text-amber-600 hover:text-amber-700 underline dark:text-amber-400 dark:hover:text-amber-300 cursor-pointer"
                  >
                    Resend verification email →
                  </button>
                ) : (
                  <p className="text-xs text-emerald-500 flex items-center gap-1">
                    ✅ Verification email sent! Please check your inbox.
                  </p>
                )}
              </div>
            )}

            {/* Google & GitHub OAuth Buttons */}
            <div className="animate-element animate-delay-400 grid grid-cols-2 gap-3.5">
              <button
                type="button"
                disabled={!!oAuth}
                onClick={() => { setOAuth('google'); signIn('google', { callbackUrl: '/auth/callback' }); }}
                className="oauth-btn h-12 w-full flex items-center justify-center gap-2.5 border border-border dark:border-white/10 rounded-2xl bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-all font-bold text-[13.5px] cursor-pointer"
              >
                <GoogleIcon />
                {oAuth === 'google' ? 'Signing in…' : 'Google'}
              </button>
              <button
                type="button"
                disabled={!!oAuth}
                onClick={() => { setOAuth('github'); signIn('github', { callbackUrl: '/auth/callback' }); }}
                className="oauth-btn h-12 w-full flex items-center justify-center gap-2.5 border border-border dark:border-white/10 rounded-2xl bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-all font-bold text-[13.5px] cursor-pointer"
              >
                <GitHubIcon />
                {oAuth === 'github' ? 'Signing in…' : 'GitHub'}
              </button>
            </div>

            {/* Divider */}
            <div className="animate-element animate-delay-500 relative flex items-center justify-center">
              <span className="w-full border-t border-border dark:border-white/10"></span>
              <span className="px-4 text-xs text-slate-400 dark:text-zinc-500 bg-slate-50 dark:bg-[#020617] absolute font-medium uppercase tracking-wider">
                or continue with email
              </span>
            </div>

            {/* Email Form */}
            <form onSubmit={submit} className="space-y-3">
              
              <div className="animate-element animate-delay-600">
                <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                  Email Address
                </label>
                <GlassInputWrapper>
                  <input
                    name="email"
                    type="email"
                    required
                    value={form.email}
                    onChange={e => set('email', e.target.value)}
                    placeholder="you@example.com"
                    className="w-full bg-transparent text-sm p-3.5 rounded-2xl focus:outline-none text-slate-800 dark:text-white"
                  />
                </GlassInputWrapper>
              </div>

              <div className="animate-element animate-delay-700">
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-bold text-brand hover:underline transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <GlassInputWrapper>
                  <div className="relative">
                    <input
                      name="password"
                      type={showP ? 'text' : 'password'}
                      required
                      value={form.password}
                      onChange={e => set('password', e.target.value)}
                      placeholder="Enter your password"
                      className="w-full bg-transparent text-sm p-3.5 pr-12 rounded-2xl focus:outline-none text-slate-800 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowP(!showP)}
                      className="absolute inset-y-0 right-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-white transition-colors"
                    >
                      {showP ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </GlassInputWrapper>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={busy}
                className="animate-element animate-delay-800 w-full h-12 flex items-center justify-center gap-2 rounded-2xl bg-brand hover:bg-blue-600 text-white font-bold text-[14.5px] transition-all shadow-lg hover:shadow-blue-500/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed mt-2"
              >
                {busy ? 'Signing In…' : 'Sign In'}
                <ArrowRight className="h-4 w-4" />
              </button>

            </form>

            <p className="animate-element animate-delay-900 text-center text-sm text-slate-500 dark:text-zinc-400">
              New here?{' '}
              <Link href="/signup" className="text-brand hover:underline font-bold transition-colors">
                Create a free account
              </Link>
            </p>
            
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

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="w-full min-h-screen bg-[#020617] flex items-center justify-center text-slate-400">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
