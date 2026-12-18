'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, ArrowLeft, GraduationCap, Mic, Building2, MailCheck } from 'lucide-react';
import { AuthLayout, SocialLogin, PasswordField, PASSWORD_RULES, ResendEmail } from '@/components/layout/AuthLayout';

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

const types = [
  { type: 'student', icon: GraduationCap, name: 'Student', detail: 'Practice interviews and prepare for a new role.', color: '#dabaff' },
  { type: 'interviewer', icon: Mic, name: 'Interviewer', detail: 'Host mock interviews and coach candidates.', color: '#ffdb75' },
  { type: 'company', icon: Building2, name: 'Company', detail: 'Post jobs and meet qualified candidates.', color: '#a7edc4' },
];

export default function SignupPage() {
  const requestedType = useSearchParams().get('type');
  const initialType = types.find(item => item.type === requestedType)?.type || '';
  const [step, setStep] = useState(initialType ? 1 : 0);
  const [form, setForm] = useState({ accountType: initialType, name: '', email: '', password: '', role: 'Full Stack Developer', companyName: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setError(''); };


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


  const login = <p className="form-switch">Already have an account? <Link className="text-link" href="/login">Log in</Link></p>;

  if (step === 0) return (
    <AuthLayout step="Step 1 of 2" title="Join PrepEdge" subtitle="How will you use PrepEdge?">
      <div className="role-options">
        {types.map(({ type, icon: Icon, color, name, detail }) => (
          <button key={type} onClick={() => pickType(type)}>
            <span className="sticker" style={{ background: color }}><Icon size={23} /></span>
            <span><b>{name}</b><small>{detail}</small></span>
            <ArrowRight size={19} />
          </button>
        ))}
      </div>
      {login}
    </AuthLayout>
  );

  if (step === 2) return (
    <AuthLayout title="Check your inbox" subtitle={<>Use the link sent to <strong>{form.email}</strong> to verify your account.</>}>
      <MailCheck size={48} className="text-brand my-5"/>
      {form.accountType === 'interviewer' && <p className="mb-4">Interviewer accounts also need approval before they can accept bookings.</p>}
      <ResendEmail email={form.email} />
      <Link className="ink-button mt-6" href="/login">Go to login <ArrowRight size={18} /></Link>
    </AuthLayout>
  );

  return (
    <AuthLayout title="Create your account" back={
      <button type="button" className="text-link mb-4 flex items-center gap-2 text-sm" onClick={() => { setStep(0); setError(''); }}>
        <ArrowLeft size={16} /> {types.find(item => item.type === form.accountType).name} · Step 2 of 2
      </button>
    }>
      {form.accountType === 'student' && <SocialLogin />}
      <form className="form-stack" onSubmit={handleSubmit}>
        <label>Full name<input name="name" autoComplete="name" required placeholder="Your name" value={form.name} onChange={e => set('name', e.target.value)} /></label>
        <label>Email address<input name="email" type="email" autoComplete="email" required placeholder="you@example.com" value={form.email} onChange={e => set('email', e.target.value)} /></label>
        {form.accountType === 'company' && <label>Company name<input name="companyName" autoComplete="organization" required placeholder="Your company" value={form.companyName} onChange={e => set('companyName', e.target.value)} /></label>}
        {form.accountType === 'student' && <label>Target role<select value={form.role} onChange={e => set('role', e.target.value)}>{ROLES.map(role => <option key={role}>{role}</option>)}</select></label>}
        <PasswordField checklist value={form.password} onChange={password => set('password', password)} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="ink-button" type="submit" disabled={loading}>{loading ? 'Creating account…' : 'Create account'} <ArrowRight size={18}/></button>
        <p className="text-center text-xs">By signing up, you agree to our <Link className="text-link" href="/terms">Terms</Link> and <Link className="text-link" href="/privacy">Privacy Policy</Link>.</p>
      </form>
      {login}
    </AuthLayout>
  );
}
