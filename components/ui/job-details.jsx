import { listingState, listingWindow } from '@/lib/hiring/hiring';
import { Briefcase } from 'lucide-react';
import { motion } from 'framer-motion';
import { EmptyState } from './empty-state';
import { Pill } from './Pill';

export function JobDetails({ job }) {
  const description = job.description?.trim();
  const skills = [...new Set((job.skills || '').split(',').map(skill => skill.trim()).filter(Boolean))];
  // The public jobs endpoint filters out listings after 15 days. This is a
  // visibility window, independent of any deadline set by the employer.
  const expiry = new Date(new Date(job.publishedAt || job.createdAt).getTime() + listingWindow);

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      className="overflow-hidden border-t border-slate-100 dark:border-slate-800 pt-4 space-y-4 break-words"
    >
      {description ? (
        <div>
          <h4 className="font-bold text-sm mb-2">About the job</h4>
          <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{description}</p>
        </div>
      ) : (
        <EmptyState compact icon={Briefcase} title="No job description provided" />
      )}
      {skills.length > 0 && (
        <div>
          <h4 className="font-bold text-sm mb-2">Required skills</h4>
          <div className="flex flex-wrap gap-1.5">
            {skills.map(skill => <Pill key={skill} variant="muted" className="max-w-full whitespace-normal">{skill}</Pill>)}
          </div>
        </div>
      )}
      {listingState(job) === 'Active' && (
        <p className="text-xs font-semibold text-muted-foreground">
          PrepEdge listing expires {expiry.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      )}
    </motion.div>
  );
}
