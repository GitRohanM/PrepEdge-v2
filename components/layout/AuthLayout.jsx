'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Eye, EyeOff, Check, Circle, LoaderCircle } from 'lucide-react';
import { signIn } from 'next-auth/react';
import Logo from '@/components/ui/logo';
import { AnimatedThemeToggler } from '@/components/ui/animated-theme-toggler';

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


export function AuthLayout({ title, subtitle, children, back, step }) {
  return (
    <main className="account-layout">
      <div className="account-main">
        <header><Logo size={36}/><AnimatedThemeToggler /></header>
        <section className="account-form">
          {back}
          {step && <span className="kicker">{step}</span>}
          <h1>{title}</h1>
          {subtitle && <p className="account-subtitle">{subtitle}</p>}
          {children}
        </section>
        <footer><Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy policy</Link> · <Link href="/contact">Help</Link></footer>
      </div>
      <aside className="account-visual">
        <Image alt="" src="/landing/interview-coach.webp" width={1402} height={1122} unoptimized />
        <h2>Practice makes <em>progress.</em></h2>
        <p>One question, one answer, one step closer.</p>
      </aside>
    </main>
  );
}

export function SocialLogin() {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(false);

  async function start(provider) {
    setBusy(provider);
    setError(false);
    try {
      await signIn(provider, { callbackUrl: '/auth/callback' });
    } catch {
      setError(true);
      setBusy('');
    }
  }
  return (
    <>
      <div className="social-actions">
        {['Google', 'GitHub'].map(name => (
          <button key={name} type="button" disabled={!!busy} onClick={() => start(name.toLowerCase())}>
            {name === 'Google' ? <GoogleIcon /> : <GitHubIcon />}
            {busy === name.toLowerCase() ? 'Signing in…' : name}
          </button>
        ))}
      </div>
      {error && <p className="form-error" role="alert">Couldn’t connect. Try again or use email.</p>}
      <div className="form-divider">or use email</div>
    </>
  );
}

export const PASSWORD_RULES = [
  { key: 'length',    label: 'At least 8 characters',                test: (p) => p.length >= 8 },
  { key: 'uppercase', label: 'One uppercase letter (A-Z)',           test: (p) => /[A-Z]/.test(p) },
  { key: 'lowercase', label: 'One lowercase letter (a-z)',           test: (p) => /[a-z]/.test(p) },
  { key: 'number',    label: 'One number (0-9)',                     test: (p) => /[0-9]/.test(p) },
  { key: 'special',   label: 'One special character (!@#$%^&*…)',    test: (p) => /[^A-Za-z0-9]/.test(p) },
];


export function PasswordField({ id = 'password', value, onChange, label = 'Password', login = false, checklist = false }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <div className="field-label">
        <label htmlFor={id}>{label}</label>
        {login && <Link className="text-link" href="/forgot-password">Forgot password?</Link>}
      </div>
      <div className="password-input">
        <input required id={id} name={id} type={visible ? 'text' : 'password'} autoComplete={login ? 'current-password' : 'new-password'}
          value={value} onChange={e => onChange(e.target.value)} placeholder={login ? 'Enter your password' : 'At least 8 characters'} />
        <button type="button" aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {checklist && (
        <ul className="password-rules">
          {PASSWORD_RULES.map(rule => {
            const passed = rule.test(value);
            return <li key={rule.key} className={passed ? 'met' : ''}>
              {passed ? <Check size={14} aria-label="Met" /> : <Circle size={9} />} {rule.label}
            </li>;
          })}
        </ul>
      )}
    </div>
  );
}

export function ResendEmail({ email }) {
  const [status, setStatus] = useState('idle');
  async function resend() {
    setStatus('busy');
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
      });
      setStatus((await response.json()).success ? 'sent' : 'error');
    } catch {
      setStatus('error');
    }
  }
  return (
    <div aria-live="polite">
      {status === 'sent' ? 'Check your inbox for a new link.' : (
        <button className="text-link inline-flex gap-2 items-center" type="button" onClick={resend} disabled={status === 'busy'}>
          {status === 'busy' && <LoaderCircle size={16} className="animate-spin" />}
          {status === 'error' ? 'Couldn’t resend. Try again' : 'Resend verification email'}
        </button>
      )}
    </div>
  );
}
