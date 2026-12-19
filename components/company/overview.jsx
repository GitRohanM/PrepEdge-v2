import { ProfileAvatar } from '@/components/ui/profile-avatar';
import Link from 'next/link';
import { AlertCircle, ArrowUpRight, Briefcase, CheckCheck, ChevronRight, MessagesSquare, Plus, Star, Users } from 'lucide-react';
import { CountUp } from '@/components/ui/count-up';
import { EmptyState } from '@/components/ui/empty-state';
import { funnelCounts, initials, listingState, milestones, missingProfileFields } from '@/lib/hiring';
import { ListingMeta } from './listing-meta';

export function CompanyHeader({ user, jobs, count }) {
  const name = user.companyName?.trim() || user.name || 'Company';
  const missing = missingProfileFields(user);
  const active = jobs.filter(job => listingState(job) === 'Active').length;
  return (
    <>
      <header className="company-heading">
        <div className="company-identity">
          <Link className="company-mark" href="/company/profile" aria-label={`${initials(name)} ${name} company profile`}>
            <ProfileAvatar square src={user.profilePhoto} name={name} alt={name + ' logo'} className="w-full h-full" />
          </Link>
          <div>
            <h1>{name}</h1>
            <p>{active} active {active === 1 ? 'job' : 'jobs'} · {count} {count === 1 ? 'application' : 'applications'}</p>
          </div>
        </div>
        <Link className="ink-button small" href="/company/jobs?new=1"><Plus size={17} /> Post a job</Link>
      </header>
      {missing.length > 0 && (
        <aside className="company-reminder">
          <AlertCircle size={18} />
          <p>Complete your profile by adding your {missing.join(' and ')}.</p>
          <Link href="/company/profile?edit=1">Edit profile <ArrowUpRight size={15} /></Link>
        </aside>
      )}
    </>
  );
}

const icons = [Users, Star, MessagesSquare, CheckCheck];

export function HiringFunnel({ applications }) {
  const counts = funnelCounts(applications);
  return (
    <section className="card-base hiring-funnel">
      <div className="hiring-title">
        <h2>Hiring funnel</h2>
        <p>Applications that reached each stage</p>
      </div>
      <ol>
        {milestones.map((stage, index) => {
          const Icon = icons[index];
          return <li key={stage}>
            <span className="stage-icon"><Icon size={21} /></span>
            <div><strong><CountUp value={counts[index]} /></strong><p>{stage}</p></div>
            {index < milestones.length - 1 && <ChevronRight className="stage-arrow" size={19} />}
          </li>;
        })}
      </ol>
    </section>
  );
}

export function JobSummary({ jobs }) {
  return (
    <section className="card-base company-listings">
      <div className="hiring-title">
        <h2><Briefcase size={19} /> Job listings</h2>
        <Link href="/company/jobs">Manage <ArrowUpRight size={15} /></Link>
      </div>
      {jobs.length ? <ul>
        {jobs.slice(0, 5).map(job => (
          <li key={job._id}>
            <h3>{job.title}</h3>
            <p>{[job.location, job.type].filter(Boolean).join(' · ')}</p>
            <ListingMeta job={job} />
            {!job.isDraft && <Link href={`/company/candidates?job=${job._id}`}>
              {job.applicants || 0} {job.applicants === 1 ? 'applicant' : 'applicants'} <ChevronRight size={14} />
            </Link>}
          </li>
        ))}
      </ul> : <EmptyState compact icon={Briefcase} title="No job listings yet" description="Post a role or save a draft to finish later." />}
    </section>
  );
}
