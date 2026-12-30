'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { useVisitor } from '@/components/landing/Navbar';
import { AuthLayout, SocialLogin, ResendEmail } from '@/components/layout/AuthLayout';
import { AddressParams } from '@/components/ui/address-params';
import { PasswordField } from '@/components/ui/password-field';
import { dashboardPath } from '@/lib/accounts/dashboard-path';
import { DEMO_LINK } from '@/lib/demo/mode';

// Someone who chose a plan goes straight on to pay for it.
const goalOf = (user, next) => next?.startsWith('/dashboard/billing') ? next : dashboardPath(user);

/** What the address says went wrong on the way here. */
function problemIn(params) {
  if (params.get('error')) return 'Sign-in failed. Please try again.';
  if (['expired', 'invalid'].includes(params.get('verified'))) return 'This verification link is no longer valid. Log in to request a new link.';
  return '';
}

export default function LoginPage() {
  const router = useRouter();
  const [params, setParams] = useState(() => new URLSearchParams());
  const next = params.get('next');
  const visitor = useVisitor();
  // Somebody who is still logged in has nothing to do here.
  useEffect(() => { if (visitor?.accountType) router.replace(goalOf(visitor, next)); }, [visitor, next, router]);
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const verified = params.get('verified');
  const [tried, setErr] = useState(null); // null until the form is sent
  const err = tried ?? problemIn(params);
  const [unver, setUnver] = useState(false);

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
      router.push(goalOf(d.user, next));
    } catch {
      setErr('Connection error. Please try again.');
    } finally {
      setBusy(false);
    }
  };


  return (
    <AuthLayout title="Welcome back" subtitle="Log in to pick up where you left off.">
      <AddressParams onRead={setParams} />
      {(verified === 'true' || verified === 'already') && <p className="form-success" role="status">Your email is verified. You can log in now.</p>}
      {params.get('deleted') && <p className="form-success" role="status">Your account is deleted. Thank you for trying PrepEdge.</p>}
      <SocialLogin />
      <form className="form-stack" onSubmit={submit}>
        <label>Email address
          <input required name="email" type="email" autoComplete="email" value={form.email}
            onChange={e => { setUnver(false); setForm({ ...form, email: e.target.value }); }} placeholder="you@example.com" />
        </label>
        <PasswordField login value={form.password} onChange={password => setForm({ ...form, password })} />
        {err && <p className="form-error" role="alert">{err}</p>}
        {unver && <div className="form-error" role="alert">Verify your email before you log in.<ResendEmail email={form.email} /></div>}
        <button className="ink-button" type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log in'} <ArrowRight size={18}/></button>
      </form>
      <p className="form-switch">New to PrepEdge? <Link className="text-link" href="/signup">Sign up free</Link></p>
      {DEMO_LINK && <p className="form-switch">Just looking? <a className="text-link" href={DEMO_LINK}>Try the demo without an account</a></p>}
    </AuthLayout>
  );
}
