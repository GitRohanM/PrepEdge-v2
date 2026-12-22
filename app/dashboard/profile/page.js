'use client';

import { useState } from 'react';
import { ProfilePhotoPicker } from '@/components/ui/profile-photo-picker';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { sendJson } from '@/lib/send-json';
import '../connect.css';
import '../account.css';

const roles = ['Frontend Developer', 'Backend Engineer', 'Full Stack Developer', 'Data Scientist', 'ML Engineer', 'DevOps Engineer', 'Android Developer', 'Cloud Architect', 'Product Manager', 'System Design'];
const levels = ['Fresher', '0-1 years', '1-2 years', '2-4 years', '4-6 years', '6+ years'];
const thisYear = new Date().getFullYear();
const years = Array.from({ length: 16 }, (_, index) => String(thisYear + 5 - index));

// The server accepts only these fields.
const fields = ['name', 'phone', 'city', 'bio', 'linkedin', 'github', 'portfolio', 'role', 'experience', 'college', 'degree', 'graduationYear', 'skills', 'targetCompanies'];
const valuesOf = user => Object.fromEntries(fields.map(name => [name, user[name] ?? '']));

export default function ProfilePage() {
  const user = useWorkspaceUser();
  const [saved, setSaved] = useState(() => valuesOf(user));
  const [form, setForm] = useState(saved);
  const [status, setStatus] = useState(''); // '', saving or saved
  const [error, setError] = useState('');
  const changed = fields.some(name => form[name] !== saved[name]);

  const field = name => ({ value: form[name], onChange: event => { setForm({ ...form, [name]: event.target.value }); setStatus(''); } });
  // Keeps an older saved value visible, and never shows a choice the student didn't make.
  const choices = (list, value) => <><option value="">Not set</option>{(value && !list.includes(value) ? [value, ...list] : list).map(item => <option key={item}>{item}</option>)}</>;

  async function save(event) {
    event.preventDefault();
    if (status === 'saving') return;
    setStatus('saving');
    setError('');
    try {
      const data = await sendJson('/api/users/profile', 'PUT', form);
      const next = valuesOf(data.user);
      setSaved(next);
      setForm(next);
      setStatus('saved');
      window.dispatchEvent(new CustomEvent('prepedge:user-updated', { detail: data.user }));
    } catch (problem) {
      setError(problem.message);
      setStatus('');
    }
  }

  return (
    <div className="tool-page connect-page account-page">
      <header><div><h1>Profile</h1><p>{user.email}</p></div></header>
      <ProfilePhotoPicker value={user.profilePhoto} name={user.name} title="Profile photo" description="Shown next to your name. It saves as soon as you choose it." />
      <form className="profile-form" onSubmit={save}>
        <fieldset disabled={status === 'saving'}>
          <legend>About you</legend>
          <label className="tool-field">Name<input required minLength={2} maxLength={80} autoComplete="name" {...field('name')} /></label>
          <label className="tool-field">Phone<input type="tel" maxLength={30} autoComplete="tel" {...field('phone')} /></label>
          <label className="tool-field">City<input maxLength={80} autoComplete="address-level2" {...field('city')} /></label>
          <label className="tool-field is-wide">Short bio<textarea rows={4} maxLength={1200} {...field('bio')} /></label>
        </fieldset>
        <fieldset disabled={status === 'saving'}>
          <legend>What you’re preparing for</legend>
          <label className="tool-field">Role<select {...field('role')}>{choices(roles, saved.role)}</select></label>
          <label className="tool-field">Experience<select {...field('experience')}>{choices(levels, saved.experience)}</select></label>
          <label className="tool-field">Skills <small>Separated by commas</small><input maxLength={500} {...field('skills')} /></label>
          <label className="tool-field">Companies you want <small>Separated by commas</small><input maxLength={500} {...field('targetCompanies')} /></label>
        </fieldset>
        <fieldset disabled={status === 'saving'}>
          <legend>Education</legend>
          <label className="tool-field">College<input maxLength={120} {...field('college')} /></label>
          <label className="tool-field">Degree<input maxLength={120} {...field('degree')} /></label>
          <label className="tool-field">Graduation year<select {...field('graduationYear')}>{choices(years, saved.graduationYear)}</select></label>
        </fieldset>
        <fieldset disabled={status === 'saving'}>
          <legend>Links</legend>
          <label className="tool-field">GitHub<input inputMode="url" maxLength={200} placeholder="github.com/you" {...field('github')} /></label>
          <label className="tool-field">LinkedIn<input inputMode="url" maxLength={200} placeholder="linkedin.com/in/you" {...field('linkedin')} /></label>
          <label className="tool-field">Website<input inputMode="url" maxLength={200} {...field('portfolio')} /></label>
        </fieldset>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="save-bar">
          <button type="submit" className="ink-button" disabled={!changed || status === 'saving'}>{status === 'saving' ? 'Saving…' : 'Save profile'}</button>
          <p role="status">{status === 'saved' ? 'Profile saved.' : changed ? 'You have unsaved changes.' : ''}</p>
        </div>
      </form>
    </div>
  );
}
