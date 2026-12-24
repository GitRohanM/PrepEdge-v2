'use client';

import { AccountSettings } from '@/components/account/account-settings';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { SaveBar, useProfileForm } from '@/components/ui/profile-form';
import { ProfilePhotoPicker } from '@/components/ui/profile-photo-picker';

const industries = ['Technology', 'Finance & Fintech', 'E-Commerce', 'Healthcare', 'Education', 'Gaming', 'Consulting', 'Manufacturing', 'Media & Entertainment', 'Other'];
const sizes = ['1-10', '11-50', '51-200', '201-500', '501-2000', '2000+'];
const fields = ['companyName', 'companyWebsite', 'industry', 'companySize', 'city', 'linkedin', 'companyDescription', 'phone'];

export default function CompanyProfilePage() {
  const user = useWorkspaceUser();
  const profile = useProfileForm(user, fields);
  const { field, choices, saving } = profile;
  return (
    <div className="tool-page connect-page account-page">
      <header><div><h1>Company profile</h1><p>{user.email}</p></div></header>
      <ProfilePhotoPicker square value={user.profilePhoto} name={user.companyName || user.name} title="Company logo" description="Shown in your workspace. It saves as soon as you choose it." />
      <form className="profile-form" onSubmit={profile.save}>
        <fieldset disabled={saving}>
          <legend>About your company</legend>
          <label className="tool-field">Company name <small>Shown on all your jobs</small><input required maxLength={120} autoComplete="organization" {...field('companyName')} /></label>
          <label className="tool-field">Website<input inputMode="url" maxLength={200} {...field('companyWebsite')} /></label>
          <label className="tool-field">Industry<select {...field('industry')}>{choices('industry', industries)}</select></label>
          <label className="tool-field">People<select {...field('companySize')}>{choices('companySize', sizes)}</select></label>
          <label className="tool-field">City<input maxLength={80} autoComplete="address-level2" {...field('city')} /></label>
          <label className="tool-field">LinkedIn<input inputMode="url" maxLength={200} placeholder="linkedin.com/company/you" {...field('linkedin')} /></label>
          <label className="tool-field is-wide">Description<textarea rows={5} maxLength={1200} {...field('companyDescription')} /></label>
          <label className="tool-field">Phone <small>Only for PrepEdge</small><input type="tel" maxLength={30} autoComplete="tel" {...field('phone')} /></label>
        </fieldset>
        <SaveBar profile={profile} />
      </form>
      <AccountSettings />
    </div>
  );
}
