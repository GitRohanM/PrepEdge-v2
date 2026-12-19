'use client';

import Link from 'next/link';
import { ArrowUpRight, Building2, Users } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { CompanyHeader, HiringFunnel, JobSummary } from '@/components/company/overview';
import { Applicant, useApplicants } from '@/components/company/applicants';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';

export default function CompanyDashboard() {
  const user = useWorkspaceUser();
  const jobs = useWorkspaceList('/api/company/jobs', 'jobs');
  const applicants = useApplicants();

  if (jobs.failed || applicants.failed) {
    return <ErrorCard message="We couldn’t load the company dashboard." onRetry={() => { jobs.retry(); applicants.retry(); }} />;
  }
  if (jobs.loading || applicants.loading) return (
    <div className="hiring-space">
      <SkeletonCard label="Loading company dashboard" />
      <SkeletonCard className="h-64" />
    </div>
  );

  return (
    <div className="hiring-space">
      <CompanyHeader user={user} jobs={jobs.items} count={applicants.items.length} />
      <HiringFunnel applications={applicants.items} />
      <div className="company-columns">
        <section className="card-base company-recent">
          <div className="hiring-title">
            <h2><Users size={19} /> Recent applicants</h2>
            <Link href="/company/candidates">View all <ArrowUpRight size={15} /></Link>
          </div>
          <p className="hire-notice" role="status">{applicants.notice}</p>
          {applicants.items.length ? applicants.items.slice(0, 5).map(app => (
            <Applicant key={app._id} app={app} change={applicants.change} />
          )) : <EmptyState compact icon={Users} title="No applications yet" description="New applicants will appear here when they apply." />}
        </section>
        <div className="hiring-space">
          <JobSummary jobs={jobs.items} />
          <Link className="company-profile-link" href="/company/profile"><Building2 size={18} /> Company profile <ArrowUpRight size={16} /></Link>
        </div>
      </div>
    </div>
  );
}
