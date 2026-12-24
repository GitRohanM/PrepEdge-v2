'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoad] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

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
        setError(d.message || 'We couldn’t send the email. Please try again.');
        return;
      }
      setSent(true);
    } catch {
      setError('Connection error. Please try again.');
    } finally {
      setLoad(false);
    }
  };


  return (
    <AuthLayout title={sent ? 'Check your inbox' : 'Forgot your password?'}
      subtitle={sent ? <>If an account exists for <b>{email}</b>, you’ll receive a link to reset your password.</> : 'Enter your email address to request a reset link.'}>
      {sent ? <button className="text-link my-4" onClick={() => setSent(false)}>Try another email</button> :
        <form className="form-stack" onSubmit={submit}>
          <label>Email address<input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="ink-button" disabled={loading}>{loading ? 'Sending…' : 'Send reset link'} <ArrowRight size={18} /></button>
        </form>}
      <Link className="text-link mt-6 flex items-center gap-2" href="/login"><ArrowLeft size={16} /> Back to login</Link>
    </AuthLayout>
  );
}
