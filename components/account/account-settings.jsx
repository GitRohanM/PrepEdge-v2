'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { PasswordField } from '@/components/ui/password-field';
import { DRAFT_KEY } from '@/components/practice/round';
import { FormDialog } from '@/components/ui/form-dialog';
import { DEMO } from '@/lib/demo/mode';
import { fetchWithSession } from '@/lib/fetch-with-session';
import { sendJson } from '@/lib/send-json';
import '@/app/dashboard/connect.css';
import './account-settings.css';

const providers = { google: 'Google', github: 'GitHub' };
const whatGoes = {
  student: 'your interviews and scores, resume results, coach messages, applications, posts and the rest of your plan',
  interviewer: 'your profile, sessions on offer, open times and posts',
  company: 'your jobs, and everything applicants sent you',
};

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [done, setDone] = useState('');
  const clear = () => { setCurrent(''); setNext(''); };
  async function change() {
    await sendJson('/api/users/account', 'PUT', { currentPassword: current, password: next });
    clear();
    setDone('Password changed. Your other devices were logged out.');
  }
  return (
    <FormDialog trigger="Change password" triggerClass="ink-button outline-button small" done={done} title="Change password" description="Your other devices will be logged out."
      action="Change password" onSubmit={change} onCancel={clear}>
      <div className="form-stack">
        <PasswordField login id="current-password" label="Current password" value={current} onChange={setCurrent} />
        <PasswordField checklist id="new-password" label="New password" value={next} onChange={setNext} />
      </div>
    </FormDialog>
  );
}

function DeleteAccount({ hasPassword }) {
  const { accountType, email } = useWorkspaceUser();
  const router = useRouter();
  const [proof, setProof] = useState('');
  async function remove() {
    await sendJson('/api/users/account', 'DELETE', hasPassword ? { password: proof } : { email: proof });
    localStorage.removeItem(DRAFT_KEY);
    router.replace('/login?deleted=1');
  }
  return (
    <FormDialog trigger="Delete account" triggerClass="ink-button outline-button small" title="Delete your account?" danger
      description={`This deletes ${whatGoes[accountType] || 'everything in your account'}. Nobody can bring it back.`}
      action="Delete for good" busyAction="Deleting…" onSubmit={remove} onCancel={() => setProof('')}>
      {hasPassword ? <div className="form-stack"><PasswordField login id="delete-password" label="Your password" value={proof} onChange={setProof} /></div>
        : <label className="tool-field">Type {email} to confirm<input required type="email" autoComplete="off" value={proof} onChange={event => setProof(event.target.value)} /></label>}
    </FormDialog>
  );
}

/** Changing the password and deleting the account. Every workspace shows it below the profile. */
export function AccountSettings() {
  const [account, setAccount] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetchWithSession('/api/users/account', { cache: 'no-store', signal: controller.signal })
      .then(response => response.json())
      .then(data => { if (!data.success) throw new Error(); setAccount(data); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  if (failed) return <section className="account-settings"><p className="form-error" role="alert">We couldn’t load your account settings. <button type="button" className="text-link" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>Try again</button></p></section>;
  if (!account) return null;
  const hasPassword = DEMO || account.hasPassword; // the demo's made-up people have none
  return (
    <section className="account-settings" aria-labelledby="account-settings-title">
      <h2 id="account-settings-title">Password and account</h2>
      <ul>
        <li>
          <div><h3>Password</h3><p>{hasPassword ? 'Change it if somebody else might know it.'
            : <>You log in with {providers[account.provider] || 'a link'}. You can <Link className="text-link" href="/forgot-password">add a password</Link> too.</>}</p></div>
          {hasPassword && <ChangePassword />}
        </li>
        <li>
          <div><h3>Delete account</h3><p>{account.blocked || 'Deletes your account and your data for good. We only keep records of payments, without your name.'}</p></div>
          {!account.blocked && <DeleteAccount hasPassword={hasPassword} />}
        </li>
      </ul>
    </section>
  );
}
