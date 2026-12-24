'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { PasswordField } from '@/components/ui/password-field';
import { passwordProblem } from '@/lib/password';

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token  = params.get('token');
  const [form, setForm]    = useState({ password: '', confirm: '' });
  const [loading, setLoad] = useState(false);
  const [done, setDone]    = useState(false);
  const [error, setError]  = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const problem = passwordProblem(form.password);
    if (problem) return setError(problem);
    if (form.password !== form.confirm) return setError('Passwords do not match');
    setLoad(true); setError('');
    try {
      const res  = await fetch('/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password: form.password }) });
      const data = await res.json();
      if (data.success) { setDone(true); setTimeout(() => router.push('/login'), 2500); }
      else setError(data.message || 'Reset failed. The link may have expired.');
    } catch { setError('Something went wrong.'); }
    setLoad(false);
  };


  if (!token) return (
    <AuthLayout title="Invalid reset link" subtitle="Request a new link to reset your password.">
      <Link href="/forgot-password" className="ink-button mt-6">Request a new link</Link>
    </AuthLayout>
  );
  return (
    <AuthLayout title={done ? 'Password updated' : 'Set a new password'}>
      {done ? <Link href="/login" className="text-link">Continue to login</Link> :
        <form className="form-stack" onSubmit={submit}>
          <PasswordField label="New password" value={form.password} onChange={password => setForm({ ...form, password })} checklist />
          <PasswordField id="confirm" label="Confirm password" value={form.confirm} onChange={confirm => setForm({ ...form, confirm })} />
          {error && <p className="form-error" role="alert">{error} <Link className="text-link" href="/forgot-password">Request a new link</Link></p>}
          <button className="ink-button" disabled={loading}>{loading ? 'Updating…' : 'Update password'} <ArrowRight size={18} /></button>
        </form>}
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return <Suspense><ResetForm /></Suspense>;
}
