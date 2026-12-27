'use client';

import { useState } from 'react';
import { DemoNote } from '@/components/demo/DemoNote';
import { DEMO, problemClass } from '@/lib/demo/mode';
import { sendJson } from '@/lib/send-json';

const valuesOf = (fields, user) => Object.fromEntries(fields.map(name => [name, user[name] ?? '']));

/** Edits some fields of the signed-in user. Only the named fields are sent. */
export function useProfileForm(user, fields) {
  const [saved, setSaved] = useState(() => valuesOf(fields, user));
  const [form, setForm] = useState(saved);
  const [status, setStatus] = useState(''); // '', saving or saved
  const [error, setError] = useState('');
  const changed = fields.some(name => form[name] !== saved[name]);

  async function save(event) {
    event.preventDefault();
    if (status === 'saving') return;
    setStatus('saving');
    setError('');
    try {
      const data = await sendJson('/api/users/profile', 'PUT', form);
      const next = valuesOf(fields, data.user);
      setSaved(next);
      setForm(next);
      setStatus('saved');
      window.dispatchEvent(new CustomEvent('prepedge:user-updated', { detail: data.user }));
    } catch (problem) {
      setError(problem.message);
      setStatus('');
    }
  }

  return {
    save, status, error, changed, saving: status === 'saving',
    field: name => ({ value: form[name], onChange: event => { setForm({ ...form, [name]: event.target.value }); setStatus(''); } }),
    // Keeps an older saved value visible, and never shows a choice the person didn't make.
    choices: (name, list) => <><option value="">Not set</option>{(saved[name] && !list.includes(saved[name]) ? [saved[name], ...list] : list).map(item => <option key={item}>{item}</option>)}</>,
  };
}

export function SaveBar({ profile }) {
  return (
    <>
      {profile.error && <p className={problemClass(profile.error)} role="alert">{profile.error}</p>}
      <DemoNote>Saving is switched off in the demo.</DemoNote>
      <div className="save-bar">
        <button type="submit" className="ink-button" disabled={DEMO || !profile.changed || profile.saving}>{profile.saving ? 'Saving…' : 'Save profile'}</button>
        <p role="status">{profile.status === 'saved' ? 'Profile saved.' : profile.changed ? 'You have unsaved changes.' : ''}</p>
      </div>
    </>
  );
}
