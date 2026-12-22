'use client';

import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { SaveBar, useProfileForm } from '@/components/ui/profile-form';
import { ProfilePhotoPicker } from '@/components/ui/profile-photo-picker';
import '@/app/dashboard/account.css';

const areas = ['Frontend Developer', 'Backend Engineer', 'Full Stack Developer', 'Data Scientist', 'ML Engineer', 'DevOps Engineer', 'Android Developer', 'Cloud Architect', 'Product Manager', 'System Design'];
const years = ['1-2 years', '2-4 years', '4-6 years', '6+ years'];
const fields = ['name', 'phone', 'city', 'expertise', 'currentCompany', 'yearsOfExperience', 'interviewerBio', 'linkedin'];

export default function InterviewerProfilePage() {
  const user = useWorkspaceUser();
  const profile = useProfileForm(user, fields);
  const { field, choices, saving } = profile;
  return (
    <div className="tool-page connect-page account-page">
      <header><div><h1>Profile</h1><p>{user.email}</p></div></header>
      {!user.isApprovedInterviewer && <p className="connect-notice">Students can’t see you yet. An admin needs to approve your profile first.</p>}
      <ProfilePhotoPicker value={user.profilePhoto} name={user.name} title="Profile photo" description="Shown next to your name in your workspace. It saves as soon as you choose it." />
      <form className="profile-form" onSubmit={profile.save}>
        <fieldset disabled={saving}>
          <legend>What students see</legend>
          <label className="tool-field">Name<input required minLength={2} maxLength={80} autoComplete="name" {...field('name')} /></label>
          <label className="tool-field">Area<select {...field('expertise')}>{choices('expertise', areas)}</select></label>
          <label className="tool-field">Company<input maxLength={120} autoComplete="organization" {...field('currentCompany')} /></label>
          <label className="tool-field">Experience<select {...field('yearsOfExperience')}>{choices('yearsOfExperience', years)}</select></label>
          <label className="tool-field">City<input maxLength={80} autoComplete="address-level2" {...field('city')} /></label>
          <label className="tool-field">LinkedIn<input inputMode="url" maxLength={200} placeholder="linkedin.com/in/you" {...field('linkedin')} /></label>
          <label className="tool-field is-wide">About you <small>Who you’ve interviewed, and how you run a session</small><textarea rows={5} maxLength={1200} {...field('interviewerBio')} /></label>
        </fieldset>
        <fieldset disabled={saving}>
          <legend>Only for PrepEdge</legend>
          <label className="tool-field">Phone<input type="tel" maxLength={30} autoComplete="tel" {...field('phone')} /></label>
        </fieldset>
        <SaveBar profile={profile} />
      </form>
    </div>
  );
}
