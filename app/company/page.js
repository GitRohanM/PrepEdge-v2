'use client';

import Link from 'next/link';
import { Users } from 'lucide-react';
import { Applicant, useApplicants } from '@/components/company/applicants';
import { HiringFunnel, JobSummary } from '@/components/company/overview';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { missingProfileFields } from '@/lib/hiring';

const SHOWN = 5;

export default function CompanyDashboard() {
  const user = useWorkspaceUser();
  const jobs = useWorkspaceList('/api/company/jobs', 'jobs');
  const applicants = useApplicants();

  if (jobs.failed || applicants.failed) return <ErrorCard message="We couldn’t load your dashboard." onRetry={() => { jobs.retry(); applicants.retry(); }} />;
  if (jobs.loading || applicants.loading) return <SkeletonCard label="Loading your dashboard" />;

  const name = user.companyName?.trim() || user.name || 'Your company';
  const missing = missingProfileFields(user);
  const waiting = applicants.items.filter(app => app.status === 'applied');
  return (
    <div className="tool-page connect-page company-home">
      <header>
        <div className="company-name">
          <ProfileAvatar square src={user.profilePhoto} name={name} alt={name + ' logo'} className="w-16 h-16 flex-none text-2xl" />
          <h1>{name}</h1>
        </div>
        <Link className="ink-button" href="/company/jobs?new=1">Post a job</Link>
      </header>
      {user.isApprovedCompany === false && <p className="connect-notice">An admin needs to approve your company before your jobs go public. A complete profile helps. You can already <Link href="/company/jobs?new=1">write a draft</Link>.</p>}
      {missing.length > 0 && <p className="connect-notice">Add your {missing.join(' and ')} to finish your profile. <Link href="/company/profile">Edit profile</Link></p>}
      <HiringFunnel applications={applicants.items} />
      <div className="tool-columns">
        <section aria-labelledby="new-title">
          <h2 id="new-title">Waiting for review</h2>
          <p className="connect-notice" role="status">{applicants.notice}</p>
          {waiting.length ? <ul className="connect-list">{waiting.slice(0, SHOWN).map(app => <Applicant key={app._id} app={app} change={applicants.change} />)}</ul>
            : <EmptyState compact icon={Users} title={applicants.items.length ? 'You’re up to date' : 'No applications yet'} description="New applicants appear here when they apply." />}
          {applicants.items.length > 0 && <Link className="see-all" href="/company/candidates">{waiting.length > SHOWN ? `See all ${waiting.length} waiting` : 'See all candidates'}</Link>}
        </section>
        <aside><JobSummary jobs={jobs.items} /></aside>
      </div>
    </div>
  );
}
