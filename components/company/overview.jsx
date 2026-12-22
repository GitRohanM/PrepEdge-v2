import Link from 'next/link';
import { Briefcase } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { funnelCounts, listingAge, listingState, milestones } from '@/lib/hiring';
import { stageLabel } from './applicants';

export function ListingFacts({ job }) {
  const state = listingState(job);
  return <><b className="stage" data-stage={state}>{state}</b><span>{listingAge(job)}</span></>;
}

export function HiringFunnel({ applications }) {
  const counts = funnelCounts(applications);
  return (
    <section className="score-band hiring-funnel" aria-labelledby="funnel-title">
      <h2 id="funnel-title">How far applicants got</h2>
      <ol>{milestones.map((stage, index) => <li key={stage}><strong>{counts[index]}</strong><span>{stageLabel(stage)}</span></li>)}</ol>
    </section>
  );
}

export function JobSummary({ jobs }) {
  return (
    <section aria-labelledby="jobs-title">
      <h2 id="jobs-title">Your jobs</h2>
      {jobs.length ? (
        <ul className="plain-list job-summary">
          {jobs.slice(0, 5).map(job => (
            <li key={job._id}>
              <h3>{job.title}</h3>
              <p className="connect-facts"><ListingFacts job={job} /></p>
              {!job.isDraft && <Link href={'/company/candidates?job=' + job._id}>{job.applicants || 0} {job.applicants === 1 ? 'applicant' : 'applicants'}</Link>}
            </li>
          ))}
          <li><Link href="/company/jobs">See all jobs</Link></li>
        </ul>
      ) : <EmptyState compact icon={Briefcase} title="No jobs yet" description="Post one, or save a draft to finish later." />}
    </section>
  );
}
