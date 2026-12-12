'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Eye, EyeOff, CheckCircle2, AlertTriangle, ArrowRight, ArrowLeft, Sparkles, Check, X, ShieldCheck } from 'lucide-react';
import { ProgressIndicator } from '@/components/ui/progress-indicator';


const ROLES = [
  'Frontend Developer',
  'Backend Engineer',
  'Full Stack Developer',
  'Data Scientist',
  'ML Engineer',
  'DevOps Engineer',
  'Android Developer',
  'System Design',
  'Cloud Architect',
  'Product Manager'
];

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
const StudentIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const InterviewerIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
    <rect x="2" y="7" width="20" height="14" rx="2" />
    <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
    <line x1="12" y1="12" x2="12" y2="16" />
    <line x1="10" y1="14" x2="14" y2="14" />
  </svg>
);

const CompanyIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M3 9h18" />
    <path d="M9 21V9" />
  </svg>
);

const GoogleIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 48 48">
    <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s12-5.373 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-2.641-.21-5.236-.611-7.743z" />
    <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
    <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
    <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C42.022 35.026 44 30.038 44 24c0-2.641-.21-5.236-.611-7.743z" />
  </svg>
);

const GitHubIcon = () => (
  <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24" className="text-slate-900 dark:text-white shrink-0">
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
  </svg>
);

const ACCOUNT_TYPES = [
  { type: 'student', icon: <StudentIcon />, title: 'Student', desc: 'Practice mock rounds, get ATS feedback, book expert slots.' },
  { type: 'interviewer', icon: <InterviewerIcon />, title: 'Interviewer', desc: 'Host mock sessions, set your rates, and evaluate candidates.' },
  { type: 'company', icon: <CompanyIcon />, title: 'Company', desc: 'Sponsor preparation events and hire ready, evaluated candidates.' }
];

// --- SUB-COMPONENTS ---
const GlassInputWrapper = ({ children }) => (
  <div className="rounded-2xl border border-border/80 bg-slate-900/[0.03] dark:bg-white/[0.04] backdrop-blur-sm transition-all focus-within:border-brand/70 focus-within:bg-brand/5 dark:focus-within:bg-brand/10">
    {children}
  </div>
);

// --- PASSWORD VALIDATION RULES ---
const PASSWORD_RULES = [
  { key: 'length',    label: 'At least 8 characters',                test: (p) => p.length >= 8 },
  { key: 'uppercase', label: 'One uppercase letter (A-Z)',           test: (p) => /[A-Z]/.test(p) },
  { key: 'lowercase', label: 'One lowercase letter (a-z)',           test: (p) => /[a-z]/.test(p) },
  { key: 'number',    label: 'One number (0-9)',                     test: (p) => /[0-9]/.test(p) },
  { key: 'special',   label: 'One special character (!@#$%^&*…)',    test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const PasswordChecklist = ({ password }) => {
  const passed = PASSWORD_RULES.filter(r => r.test(password)).length;
  const total  = PASSWORD_RULES.length;
  const pct    = Math.round((passed / total) * 100);

  const strengthLabel = passed === 0 ? '' : passed <= 2 ? 'Weak' : passed <= 3 ? 'Fair' : passed <= 4 ? 'Good' : 'Strong';
  const strengthColor = passed <= 2
    ? 'bg-red-500'
    : passed <= 3
      ? 'bg-amber-500'
      : passed <= 4
        ? 'bg-blue-500'
        : 'bg-emerald-500';
  const strengthTextColor = passed <= 2
    ? 'text-red-500'
    : passed <= 3
      ? 'text-amber-500'
      : passed <= 4
        ? 'text-blue-500'
        : 'text-emerald-500';

  return (
    <div className="mt-2.5 space-y-2.5">
      {/* Strength bar */}
      <div className="flex items-center gap-2.5">
        <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${strengthColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        {strengthLabel && (
          <span className={`text-[11px] font-bold uppercase tracking-wider ${strengthTextColor} transition-colors duration-300`}>
            {strengthLabel}
          </span>
        )}
      </div>

      {/* Rules checklist */}
      <div className="grid grid-cols-1 gap-1">
        {PASSWORD_RULES.map((rule) => {
          const ok = rule.test(password);
          return (
            <div
              key={rule.key}
              className={`flex items-center gap-2 text-[12px] font-medium transition-all duration-300 ${
                !password
                  ? 'text-slate-400 dark:text-zinc-500'
                  : ok
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-500/80 dark:text-red-400/80'
              }`}
            >
              <span className={`flex items-center justify-center w-4 h-4 rounded-full transition-all duration-300 ${
                !password
                  ? 'bg-slate-200 dark:bg-white/10'
                  : ok
                    ? 'bg-emerald-500/15 dark:bg-emerald-500/20'
                    : 'bg-red-500/10 dark:bg-red-500/15'
              }`}>
                {!password ? (
                  <div className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-zinc-500" />
                ) : ok ? (
                  <Check className="w-3 h-3 text-emerald-500 stroke-[3]" />
                ) : (
                  <X className="w-3 h-3 text-red-500/70 stroke-[3]" />
                )}
              </span>
              {rule.label}
            </div>
          );
        })}
      </div>
    </div>
  );
};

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

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ accountType: '', name: '', email: '', password: '', role: 'Full Stack Developer', companyName: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [oAuth, setOAuth] = useState('');
  const [showP, setShowP] = useState(false);
  const [mounted, setMounted] = useState(false);

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setError(''); };

  useEffect(() => {
    setMounted(true);
    // Explicitly sign out on signup page mount to clear any lingering active sessions
    fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
      .then(() => {
        localStorage.removeItem('user');
      })
      .catch(() => {});
  }, []);

  const pickType = (type) => { set('accountType', type); setStep(1); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) return setError('Full name is required.');
    if (!form.email.trim()) return setError('Email address is required.');
    const failedRule = PASSWORD_RULES.find(r => !r.test(form.password));
    if (failedRule) return setError(`Password requirement not met: ${failedRule.label}`);
    if (form.accountType === 'company' && !form.companyName.trim()) return setError('Company name is required.');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify(form) 
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setStep(2);
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!mounted) {
    return <div className="w-full min-h-screen bg-transparent" />;
  }

  const typeInfo = ACCOUNT_TYPES.find(t => t.type === form.accountType);

  return (
    <div className="h-[100dvh] max-h-[100dvh] w-full flex flex-col md:flex-row bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-white transition-colors duration-300 overflow-hidden">
      
      {/* LEFT COLUMN: REGISTRATION STEPS */}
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

            {/* Signup Progress Indicator */}
            <div className="animate-element animate-delay-150 flex justify-start my-1.5">
              <ProgressIndicator 
                step={step + 1} 
                hideButtons={true} 
                className="scale-90 origin-left"
              />
            </div>

            {/* STEP 0: JOURNEY SELECTION */}
            {step === 0 && (
              <>
                <div className="space-y-2">
                  <div className="animate-element animate-delay-100 inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/5 px-3.5 py-1 text-xs font-bold text-brand uppercase tracking-wider">
                    ✦ Get Started Free
                  </div>
                  <h1 className="animate-element animate-delay-200 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-clash leading-tight">
                    Choose your <span className="text-gradient">journey</span>
                  </h1>
                  <p className="animate-element animate-delay-300 text-sm text-slate-500 dark:text-zinc-400">
                    Select how you want to prepare and succeed.
                  </p>
                </div>

                {/* Account Type Vertical Stacking */}
                <div className="flex flex-col gap-3 w-full">
                  {ACCOUNT_TYPES.map((t, index) => (
                    <button
                      key={t.type}
                      onClick={() => pickType(t.type)}
                      className={`animate-element animate-delay-${300 + index * 100} w-full p-4 rounded-3xl border border-border dark:border-white/10 bg-white dark:bg-white/5 hover:bg-brand/5 dark:hover:bg-brand/10 hover:border-brand/50 dark:hover:border-brand/40 shadow-soft transition-all text-left flex items-start gap-4 cursor-pointer group`}
                    >
                      <div className="w-12 h-12 rounded-xl bg-brand/5 border border-brand/10 flex items-center justify-center shrink-0 shadow-sm transition-colors group-hover:bg-brand/10">
                        {t.icon}
                      </div>
                      <div className="flex-1 space-y-1">
                        <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5 leading-none">
                          {t.title}
                          <ArrowRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-brand shrink-0" />
                        </div>
                        <p className="text-[12.5px] text-slate-500 dark:text-zinc-400 font-medium leading-relaxed">
                          {t.desc}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>

                <p className="animate-element animate-delay-600 text-center text-sm text-slate-500 dark:text-zinc-400">
                  Already have an account?{' '}
                  <Link href="/login" className="text-brand hover:underline font-bold transition-colors">
                    Log in
                  </Link>
                </p>
              </>
            )}

            {/* STEP 1: REGISTRATION DETAILS FORM */}
            {step === 1 && (
              <>
                <div className="space-y-2">
                  <button 
                    onClick={() => { setStep(0); setError(''); }}
                    className="animate-element animate-delay-100 flex items-center gap-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs font-bold transition-colors uppercase tracking-wider cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to journey selection
                  </button>

                  <div className="animate-element animate-delay-150 inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/5 px-3.5 py-1 text-xs font-bold text-brand uppercase tracking-wider">
                    ✦ {typeInfo?.title} details
                  </div>
                  <h1 className="animate-element animate-delay-200 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-clash leading-tight">
                    Create your <span className="text-gradient">account</span>
                  </h1>
                </div>

                {error && (
                  <div className="flex items-center gap-2.5 bg-red-500/10 border border-red-500/20 text-red-500 text-sm rounded-xl px-4 py-3 font-medium animate-element">
                    <AlertTriangle className="h-4.5 w-4.5 shrink-0" />
                    {error}
                  </div>
                )}

                {/* Google & GitHub OAuth Buttons */}
                <div className="animate-element animate-delay-300 grid grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    disabled={!!oAuth}
                    onClick={() => { setOAuth('google'); signIn('google', { callbackUrl: '/auth/callback' }); }}
                    className="oauth-btn h-12 w-full flex items-center justify-center gap-2.5 border border-border dark:border-white/10 rounded-2xl bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-all font-bold text-[13.5px] cursor-pointer"
                  >
                    <GoogleIcon />
                    Google
                  </button>
                  <button
                    type="button"
                    disabled={!!oAuth}
                    onClick={() => { setOAuth('github'); signIn('github', { callbackUrl: '/auth/callback' }); }}
                    className="oauth-btn h-12 w-full flex items-center justify-center gap-2.5 border border-border dark:border-white/10 rounded-2xl bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-all font-bold text-[13.5px] cursor-pointer"
                  >
                    <GitHubIcon />
                    GitHub
                  </button>
                </div>

                {/* Divider */}
                <div className="animate-element animate-delay-350 relative flex items-center justify-center">
                  <span className="w-full border-t border-border dark:border-white/10"></span>
                  <span className="px-4 text-xs text-slate-400 dark:text-zinc-500 bg-slate-50 dark:bg-[#020617] absolute font-medium uppercase tracking-wider">
                    or
                  </span>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="animate-element animate-delay-400">
                    <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                      Full Name
                    </label>
                    <GlassInputWrapper>
                      <input
                        value={form.name}
                        onChange={e => set('name', e.target.value)}
                        placeholder="Your full name"
                        required
                        className="w-full bg-transparent text-sm p-3.5 rounded-2xl focus:outline-none text-slate-800 dark:text-white"
                      />
                    </GlassInputWrapper>
                  </div>

                  <div className="animate-element animate-delay-500">
                    <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                      Email Address
                    </label>
                    <GlassInputWrapper>
                      <input
                        type="email"
                        value={form.email}
                        onChange={e => set('email', e.target.value)}
                        placeholder="you@example.com"
                        required
                        className="w-full bg-transparent text-sm p-3.5 rounded-2xl focus:outline-none text-slate-800 dark:text-white"
                      />
                    </GlassInputWrapper>
                  </div>

                  {form.accountType === 'company' && (
                    <div className="animate-element animate-delay-550">
                      <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                        Company Name
                      </label>
                      <GlassInputWrapper>
                        <input
                          value={form.companyName}
                          onChange={e => set('companyName', e.target.value)}
                          placeholder="Your company name"
                          required
                          className="w-full bg-transparent text-sm p-3.5 rounded-2xl focus:outline-none text-slate-800 dark:text-white"
                        />
                      </GlassInputWrapper>
                    </div>
                  )}

                  {form.accountType === 'student' && (
                    <div className="animate-element animate-delay-550">
                      <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                        Target Role
                      </label>
                      <GlassInputWrapper>
                        <select
                          value={form.role}
                          onChange={e => set('role', e.target.value)}
                          className="w-full bg-transparent text-sm p-3.5 rounded-2xl focus:outline-none text-slate-800 dark:text-white cursor-pointer select-none appearance-none"
                          style={{
                            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' fill='none' stroke='%236b7280' stroke-width='2' viewBox='0 0 24 24'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`,
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: 'right 14px center',
                            backgroundSize: 14,
                          }}
                        >
                          {ROLES.map(r => (
                            <option key={r} className="bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-white">
                              {r}
                            </option>
                          ))}
                        </select>
                      </GlassInputWrapper>
                    </div>
                  )}

                  <div className="animate-element animate-delay-600">
                    <label className="block text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
                      Password
                    </label>
                    <GlassInputWrapper>
                      <div className="relative">
                        <input
                          type={showP ? 'text' : 'password'}
                          value={form.password}
                          onChange={e => set('password', e.target.value)}
                          placeholder="Create a strong password"
                          required
                          className="w-full bg-transparent text-sm p-3.5 pr-12 rounded-2xl focus:outline-none text-slate-800 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setShowP(s => !s)}
                          className="absolute inset-y-0 right-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-white transition-colors"
                        >
                          {showP ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      </div>
                    </GlassInputWrapper>
                    {/* Live password strength checklist */}
                    <PasswordChecklist password={form.password} />
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading || PASSWORD_RULES.some(r => !r.test(form.password))}
                    className="animate-element animate-delay-700 w-full h-12 flex items-center justify-center gap-2 rounded-2xl bg-brand hover:bg-blue-600 text-white font-bold text-[14.5px] transition-all shadow-lg hover:shadow-blue-500/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                  >
                    {loading ? 'Creating account…' : 'Create Account'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <p className="animate-element animate-delay-800 text-center text-sm text-slate-500 dark:text-zinc-400">
                  Already have an account?{' '}
                  <Link href="/login" className="text-brand hover:underline font-bold transition-colors">
                    Log in
                  </Link>
                </p>
              </>
            )}

            {/* STEP 2: VERIFICATION LINK SENT SUCCESS */}
            {step === 2 && (
              <div className="text-center py-6 animate-element">
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto mb-6 border border-emerald-500/20 shadow-glow">
                  <CheckCircle2 className="h-8 w-8 stroke-[2.5]" />
                </div>
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-clash leading-tight">
                  Check your <span className="text-gradient">inbox</span>!
                </h1>
                <p className="mt-3.5 text-sm text-slate-500 dark:text-zinc-400 leading-relaxed max-w-sm mx-auto font-medium">
                  We sent an email verification link to <strong className="text-brand">{form.email}</strong>. Please click it to activate your account.
                </p>

                <div className="mt-6 p-4 rounded-2xl bg-brand/5 border border-brand/20 text-slate-600 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed text-xs">
                  Didn&apos;t receive it? Check your spam folder or click to{' '}
                  <button 
                    onClick={async () => { await fetch('/api/auth/resend-verification', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ email:form.email }) }); }}
                    className="bg-none border-none cursor-pointer text-brand hover:text-blue-600 font-bold underline p-0 font-medium"
                  >
                    resend email
                  </button>.
                </div>

                <Link 
                  href="/login" 
                  className="mt-8 inline-flex items-center justify-center rounded-2xl bg-brand hover:bg-blue-600 text-white font-bold px-8 py-3.5 transition-all shadow-lg hover:shadow-blue-500/20 text-sm cursor-pointer"
                >
                  Go to Login →
                </Link>
              </div>
            )}

            <p className="animate-element animate-delay-1000 text-center text-xs text-slate-400 dark:text-zinc-500 leading-relaxed max-w-xs mx-auto">
              By registering, you agree to our{' '}
              <Link href="/terms" className="hover:underline font-bold text-slate-500 dark:text-zinc-400">Terms</Link>
              {' '}and{' '}
              <Link href="/privacy" className="hover:underline font-bold text-slate-500 dark:text-zinc-400">Privacy Policy</Link>.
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
