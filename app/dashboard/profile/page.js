'use client';

import { SaveBar, useProfileForm } from '@/components/ui/profile-form';
import { ProfilePhotoPicker } from '@/components/ui/profile-photo-picker';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import '../connect.css';
import '../account.css';

const roles = ['Frontend Developer', 'Backend Engineer', 'Full Stack Developer', 'Data Scientist', 'ML Engineer', 'DevOps Engineer', 'Android Developer', 'Cloud Architect', 'Product Manager', 'System Design'];
const levels = ['Fresher', '0-1 years', '1-2 years', '2-4 years', '4-6 years', '6+ years'];
const thisYear = new Date().getFullYear();
const years = Array.from({ length: 16 }, (_, index) => String(thisYear + 5 - index));

// The server accepts only these fields.
const fields = ['name', 'phone', 'city', 'bio', 'linkedin', 'github', 'portfolio', 'role', 'experience', 'college', 'degree', 'graduationYear', 'skills', 'targetCompanies'];

export default function ProfilePage() {
  const user = useWorkspaceUser();
  const profile = useProfileForm(user, fields);
  const { field, choices, saving } = profile;

  return (
    <div className="tool-page connect-page account-page">
      <header><div><h1>Profile</h1><p>{user.email}</p></div></header>
      <ProfilePhotoPicker value={user.profilePhoto} name={user.name} title="Profile photo" description="Shown next to your name. It saves as soon as you choose it." />
      <form className="profile-form" onSubmit={profile.save}>
        <fieldset disabled={saving}>
          <legend>About you</legend>
          <label className="tool-field">Name<input required minLength={2} maxLength={80} autoComplete="name" {...field('name')} /></label>
          <label className="tool-field">Phone<input type="tel" maxLength={30} autoComplete="tel" {...field('phone')} /></label>
          <label className="tool-field">City<input maxLength={80} autoComplete="address-level2" {...field('city')} /></label>
          <label className="tool-field is-wide">Short bio<textarea rows={4} maxLength={1200} {...field('bio')} /></label>
        </fieldset>
        <fieldset disabled={saving}>
          <legend>What you’re preparing for</legend>
          <label className="tool-field">Role<select {...field('role')}>{choices('role', roles)}</select></label>
          <label className="tool-field">Experience<select {...field('experience')}>{choices('experience', levels)}</select></label>
          <label className="tool-field">Skills <small>Separated by commas</small><input maxLength={500} {...field('skills')} /></label>
          <label className="tool-field">Companies you want <small>Separated by commas</small><input maxLength={500} {...field('targetCompanies')} /></label>
        </fieldset>
        <fieldset disabled={saving}>
          <legend>Education</legend>
          <label className="tool-field">College<input maxLength={120} {...field('college')} /></label>
          <label className="tool-field">Degree<input maxLength={120} {...field('degree')} /></label>
          <label className="tool-field">Graduation year<select {...field('graduationYear')}>{choices('graduationYear', years)}</select></label>
        </fieldset>
        <fieldset disabled={saving}>
          <legend>Links</legend>
          <label className="tool-field">GitHub<input inputMode="url" maxLength={200} placeholder="github.com/you" {...field('github')} /></label>
          <label className="tool-field">LinkedIn<input inputMode="url" maxLength={200} placeholder="linkedin.com/in/you" {...field('linkedin')} /></label>
          <label className="tool-field">Website<input inputMode="url" maxLength={200} {...field('portfolio')} /></label>
        </fieldset>
        <SaveBar profile={profile} />
      </form>
    </div>
  );
}
