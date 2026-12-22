'use client';
import { useSearchParams } from 'next/navigation';
import { ListingMeta } from '@/components/company/listing-meta';
import { jobTypes as TYPES, listingState } from '@/lib/hiring';
import { JobDetails } from '@/components/ui/job-details';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { useState } from 'react';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Pill } from '@/components/ui/Pill';
import { motion, AnimatePresence } from 'framer-motion';
import { Briefcase, MapPin, DollarSign, Sparkles, Trash2, Plus, X, ListCollapse, ChevronDown, ChevronUp } from 'lucide-react';

const blank = { title: '', location: '', type: 'Full-time', skills: '', description: '', salary: '' };

const JOB_TEMPLATES = [
  {
    title: 'Senior Frontend Engineer (React/Next.js)',
    location: 'Bangalore / Remote',
    type: 'Full-time',
    skills: 'React, Next.js, TailwindCSS, TypeScript, Webpack, Git',
    salary: '₹12 - ₹18 LPA',
    description: `We are looking for a Senior Frontend Engineer to build high-performance, accessible, and beautiful web applications. You will collaborate closely with UI/UX designers to implement sleek interfaces, optimize load times, manage application state, and establish clean React architectures.

Key Responsibilities:
- Design and develop robust Next.js components using glassmorphism and tailwind CSS.
- Optimize frontend bundles, reduce Core Web Vitals latency, and ensure responsive cross-browser compatibility.
- Conduct code reviews, establish standards, and collaborate on API integration schemas.`
  },
  {
    title: 'Backend Infrastructure Engineer (Node.js/Go)',
    location: 'Remote',
    type: 'Full-time',
    skills: 'Node.js, Express, PostgreSQL, Redis, MongoDB, Docker, AWS',
    salary: '₹15 - ₹24 LPA',
    description: `Join our core platform infrastructure team to design, build, and optimize highly scalable REST & GraphQL APIs. You will architect database schemas, design redis-based caching pipelines, secure auth endpoints with JWT cookies, and implement message queues for async processes.

Key Responsibilities:
- Build and maintain scalable backend services using Node.js/Go.
- Optimize complex database queries, connection pools, and design migration steps.
- Configure secure rate limiters, implement health-monitoring endpoints, and containerize systems with Docker.`
  },
  {
    title: 'Technical Product Manager',
    location: 'Mumbai (Hybrid)',
    type: 'Full-time',
    skills: 'Product Strategy, Roadmap Design, Agile/Scrum, Figma, Mixpanel, SQL',
    salary: '₹18 - ₹26 LPA',
    description: `We are looking for a Technical Product Manager to lead feature strategy, write comprehensive PRDs, and coordinate execution. You will map user feedback, build roadmap priorities, outline spec definitions, and measure core conversion metrics.

Key Responsibilities:
- Drive weekly sprint priorities and align development progress across stakeholders.
- Author clear specifications and detail API structures/user-flows for dev teams.
- Conduct product analytics and run user interviews to refine features.`
  },
  {
    title: 'Machine Learning Engineer',
    location: 'Bangalore (On-site)',
    type: 'Full-time',
    skills: 'Python, PyTorch, Pandas, Scikit-Learn, SQL, AWS, MLops',
    salary: '₹16 - ₹25 LPA',
    description: `We are seeking an ML Engineer to build, evaluate, and scale predictive intelligence models. You will clean large unstructured datasets, engineer features, tune deep learning architectures, deploy APIs via AWS SageMaker, and establish MLOps workflows.

Key Responsibilities:
- Design and implement state-of-the-art predictive models for customer personalization.
- Optimize data processing pipelines and automate ingestion steps.
- Monitor models in production, log performance drift, and run active retraining runs.`
  }
];

export default function JobsPage() {
  const { items: jobs, setItems: setJobs, loading, failed, retry } = useWorkspaceList('/api/company/jobs', 'jobs');
  const params = useSearchParams();
  const [showForm, setShowForm] = useState(params.get('new') === '1');
  const [draftId, setDraftId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(blank);
  const [expandedJobId, setExpandedJobId] = useState(null);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  function startForm(draft) {
    setDraftId(draft?._id || '');
    setForm(draft ? Object.fromEntries(Object.keys(blank).map(key => [key, draft[key] || blank[key]])) : blank);
    setShowForm(true);
    setError('');
    setNotice('');
    window.scrollTo({ top: 0 });
  }

  async function save(method, body) {
    if (saving) return;
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const res = await fetch('/api/company/jobs', {
        method, credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!data.success) return setError(data.message || 'Unable to save this change.');
      if (method === 'DELETE') {
        setJobs(rows => rows.filter(row => row._id !== body.id));
        setNotice('Listing removed.');
      } else {
        setJobs(rows => [data.job, ...rows.filter(row => row._id !== data.job._id)]);
        setNotice(body.close ? 'Listing closed.' : body.isDraft ? 'Draft saved.' : 'Job published.');
        setShowForm(false);
        setDraftId('');
        setForm(blank);
      }
    } catch {
      setError('Could not update this listing. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  function submit(isDraft) {
    if (form.title.trim()) save(draftId ? 'PUT' : 'POST', { ...form, id: draftId || undefined, isDraft });
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="hiring-space company-jobs"
    >
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
            Job <span className="gradient-text">Listings</span>
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Drafts stay private. Published jobs accept applications for 15 days.
          </p>
        </div>
        <GradientButton
          disabled={saving}
          onClick={() => showForm ? setShowForm(false) : startForm()}
          size="sm"
          className="shadow-md shadow-blue-500/10 gap-1.5 font-bold"
        >
          {showForm ? (
            <>
              <X size={14} /> Close
            </>
          ) : (
            <>
              <Plus size={14} /> Post Job
            </>
          )}
        </GradientButton>
      </div>

      {error && <p role="alert">{error}</p>}
      {notice && <p role="status" className="hire-notice">{notice}</p>}
      <AnimatePresence initial={false}>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <Card className="border-2 border-brand bg-[#3b82f6]/[0.01] dark:bg-[#2f6df0]/[0.01] p-6 space-y-5 shadow-glow mb-6">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <h3 className="font-extrabold text-[#0f172a] dark:text-white text-base">{draftId ? 'Edit draft' : 'New job listing'}</h3>
                <span className="text-[11px] font-semibold text-muted-foreground">Post details</span>
              </div>

              {/* Quick Fill Templates Selector */}
              <div className="space-y-2 pb-2">
                <Label className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                  <Sparkles size={13} className="text-caution" /> Start from a template
                </Label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {JOB_TEMPLATES.map((tmpl) => (
                    <button
                      key={tmpl.title}
                      type="button"
                      onClick={() => setForm(tmpl)}
                      className="px-3.5 py-1.5 rounded-full border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 dark:border-slate-800 dark:hover:border-indigo-400 dark:hover:bg-indigo-500/5 text-xs font-bold text-slate-700 dark:text-muted-foreground hover:text-blue-600 dark:hover:text-indigo-400 transition-all cursor-pointer select-none"
                    >
                      {tmpl.title.split(' (')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="job-title" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                  <Briefcase size={13} /> Job Title *
                </Label>
                <Input id="job-title"
                  value={form.title}
                  onChange={e => set('title', e.target.value)}
                  placeholder="e.g. Senior Frontend Developer"
                  className="rounded-xl font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="location" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                    <MapPin size={13} /> Location
                  </Label>
                  <Input id="location"
                    value={form.location}
                    onChange={e => set('location', e.target.value)}
                    placeholder="e.g. Bangalore / Remote"
                    className="rounded-xl font-semibold"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="job-type" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                    <ListCollapse size={13} /> Job Type
                  </Label>
                  <select id="job-type"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-sm font-semibold text-[#0f172a] dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    value={form.type}
                    onChange={e => set('type', e.target.value)}
                  >
                    {TYPES.map(t => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="required-skills" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                    🔧 Required Skills
                  </Label>
                  <Input id="required-skills"
                    value={form.skills}
                    onChange={e => set('skills', e.target.value)}
                    placeholder="React, Node.js, Python..."
                    className="rounded-xl font-semibold"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="salary-package" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                    <DollarSign size={13} /> Salary / Package
                  </Label>
                  <Input id="salary-package"
                    value={form.salary}
                    onChange={e => set('salary', e.target.value)}
                    placeholder="e.g. ₹12 - ₹18 LPA"
                    className="rounded-xl font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="job-description" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                  Job Description
                </Label>
                <Textarea id="job-description"
                  value={form.description}
                  onChange={e => set('description', e.target.value)}
                  placeholder="Provide details about responsibilities, qualifications, and benefits..."
                  rows={4}
                  className="min-h-[100px] rounded-xl font-semibold text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-2.5 justify-end pt-3 border-t border-slate-100 dark:border-slate-850">
                <button
                  disabled={saving}
                  onClick={() => setShowForm(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 border-none cursor-pointer font-bold text-xs text-slate-700 dark:text-slate-300 transition-colors"
                >
                  Cancel
                </button>
                <button className="outline-button" disabled={saving || loading || !form.title.trim()} onClick={() => submit(true)}>
                  Save draft
                </button>
                <GradientButton
                  onClick={() => submit(false)}
                  disabled={saving || loading || !form.title.trim()}
                  className="px-6 h-10 shadow-md shadow-blue-500/10 font-bold"
                >
                  {saving ? 'Saving…' : 'Publish job'}
                </GradientButton>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Jobs list */}
      {failed ? (
        <ErrorCard message="We couldn’t load your job listings." onRetry={retry} />
      ) : loading ? (
        <SkeletonCard label="Loading job listings" />
      ) : jobs.length === 0 && !showForm ? (
        <EmptyState title="No jobs posted yet" description="Post a job or start with a template to share your first opening." />
      ) : (
        <div className="flex flex-col gap-4">
          {jobs.map(j => {
            const isExpanded = expandedJobId === j._id;
            return (
              <Card key={j._id} className="p-6 flex flex-col gap-4 shadow-elevated relative overflow-hidden">
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="font-extrabold text-lg text-slate-900 dark:text-white leading-tight">
                        {j.title}
                      </h3>
                      <Pill variant="info" className="px-2.5 py-0.5 font-bold uppercase tracking-wider text-[9px]">
                        {j.type}
                      </Pill>
                    </div>

                    <div className="flex gap-4 text-xs font-semibold text-muted-foreground flex-wrap">
                      {j.location && (
                        <span className="flex items-center gap-1">
                          <MapPin size={13} className="opacity-70" /> {j.location}
                        </span>
                      )}
                      {j.salary && (
                        <span className="flex items-center gap-1">
                          <DollarSign size={13} className="opacity-70" /> {j.salary}
                        </span>
                      )}
                      <ListingMeta job={j} />
                    </div>

                    {j.skills && !isExpanded && (
                      <div className="flex flex-wrap gap-1 pt-1.5">
                        {j.skills.split(',').map(s => s.trim()).filter(Boolean).map(skill => (
                          <Pill key={skill} variant="muted" className="text-[10px] px-2 py-0.5 rounded-md font-semibold">
                            {skill}
                          </Pill>
                        ))}
                      </div>
                    )}

                    {j.description && !isExpanded && (
                      <p className="text-[13px] leading-relaxed text-slate-600 dark:text-muted-foreground pt-2 whitespace-pre-line">
                        {j.description}
                      </p>
                    )}

                    <button
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedJobId(isExpanded ? null : j._id)}
                      className="mt-3 flex items-center gap-1 text-xs font-extrabold text-brand hover:underline transition-all select-none hover:translate-x-0.5"
                    >
                      {isExpanded ? (
                        <>
                          <span>Hide job details</span>
                          <ChevronUp size={13} strokeWidth={2.5} />
                        </>
                      ) : (
                        <>
                          <span>View job details</span>
                          <ChevronDown size={13} strokeWidth={2.5} />
                        </>
                      )}
                    </button>
                  </div>

                  <button
                    disabled={saving || showForm}
                    onClick={() => {
                      if (window.confirm('Permanently remove ' + j.title + '? Its applications will disappear from the company workspace.')) {
                        save('DELETE', { id: j._id });
                      }
                    }}
                    className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-negative dark:bg-red-500/10 dark:hover:bg-red-500/20 dark:text-red-400 border border-red-100 dark:border-red-550/20 transition-all cursor-pointer shrink-0 mt-0.5 hover:scale-[1.03]"
                    aria-label={'Remove job ' + j.title}
                    title="Remove Job"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="listing-controls">
                  {j.isDraft ? <button className="outline-button" disabled={saving || showForm} onClick={() => startForm(j)}>
                    Edit draft
                  </button> : <>
                    <span>{j.applicants || 0} {j.applicants === 1 ? 'application' : 'applications'}</span>
                    {listingState(j) === 'Active' &&
                      <button className="outline-button" disabled={saving || showForm} onClick={() => {
                        if (window.confirm('Close ' + j.title + ' to new applications? Existing applications will be kept.')) {
                          save('PUT', { id: j._id, close: true });
                        }
                      }}>Close listing</button>}
                  </>}
                </div>
                <AnimatePresence initial={false}>
                  {isExpanded && <JobDetails job={j} />}
                </AnimatePresence>
              </Card>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
