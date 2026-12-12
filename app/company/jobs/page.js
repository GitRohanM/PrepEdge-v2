'use client';
import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Pill } from '@/components/ui/Pill';
import { motion, AnimatePresence } from 'framer-motion';
import { Briefcase, MapPin, DollarSign, Calendar, Sparkles, Trash2, Plus, X, ListCollapse, ChevronDown, ChevronUp } from 'lucide-react';

const TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Remote'];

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

function getStructuredJobDetails(j) {
  const companyName = j.companyName || 'UM IT Private Limited';
  const roleTitle = j.title || 'Software Engineer';
  const skills = j.skills ? j.skills.split(',').map(s => s.trim()).filter(Boolean) : ['React', 'JavaScript', 'CSS', 'Git'];
  
  let responsibilities = [
    `Work on core software development and feature integrations.`,
    `Build and test scalable applications and endpoints.`,
    `Collaborate with engineering teams to maintain clean architectures.`
  ];
  let qualifications = [
    `Students or graduates in Computer Science, IT, Software Engineering, or related technical fields.`,
    `Strong problem-solving capability and passion for active development.`
  ];
  let preferredSkills = [
    `Knowledge of source code version control utilities like Git/GitHub.`,
    `Familiarity with standard software development workflow strategies.`
  ];
  let benefits = [
    `Certificate of Internship for career transition tracks.`,
    `Swags, goodies, and premium mentoring credits.`,
    `Potential full-time career placement offers based on performance.`
  ];

  const t = roleTitle.toLowerCase();
  if (t.includes('frontend') || t.includes('react') || t.includes('ui') || t.includes('design')) {
    responsibilities = [
      `Design and develop modular, highly responsive frontend interfaces.`,
      `Optimize client bundle files, improve Core Web Vitals, and establish fluid UI states.`,
      `Integrate database schemas and APIs seamlessly into user interfaces.`
    ];
    qualifications = [
      `Students or graduates in Computer Science, IT, Web Design, or creative media domains.`,
      `Solid understanding of HTML5 semantic tags, CSS3 selectors, and ES6+ JS.`
    ];
    preferredSkills = [
      `Experience with Next.js rendering configurations and Tailwind.`,
      `Familiarity with layout designs and wireframing in Figma.`
    ];
  } else if (t.includes('backend') || t.includes('node') || t.includes('go') || t.includes('infra') || t.includes('api')) {
    responsibilities = [
      `Implement secure REST/GraphQL API systems, auth validations, and query scripts.`,
      `Configure database setups, cache pipelines, and data migration actions.`,
      `Secure communication networks, configure rate limits, and build system alerts.`
    ];
    qualifications = [
      `Students or graduates in Computer Science, Systems Engineering, IT, or related fields.`,
      `Solid grasp of standard server architectures and database engines.`
    ];
    preferredSkills = [
      `Familiarity with PostgreSQL database schema optimization.`,
      `Knowledge of Docker virtualization pipelines.`
    ];
  } else if (t.includes('data') || t.includes('analyst') || t.includes('python')) {
    responsibilities = [
      `Author data processing workflows, analytical data pipelines, and validation steps.`,
      `Construct clear stakeholders telemetry dashboards and optimize ETL executions.`,
      `Perform statistical investigations to identify user activity trends.`
    ];
    qualifications = [
      `Students or graduates in Computer Science, Data Science, Mathematics, or Economics.`,
      `Proficient in writing SQL data scripts and pandas query routines.`
    ];
    preferredSkills = [
      `Experience creating visuals in PowerBI, Tableau, or similar toolsets.`,
      `Basic knowledge of analytical models inside Scikit-Learn.`
    ];
  } else if (t.includes('ml') || t.includes('machine learning') || t.includes('ai') || t.includes('nlp')) {
    responsibilities = [
      `Train, audit, and deploy machine learning models and pipeline structures.`,
      `Perform validation tests to evaluate statistical models and hyperparameter tunes.`,
      `Optimize LLM deployments and implement pipeline monitors.`
    ];
    qualifications = [
      `Students or graduates in Computer Science, Mathematics, Artificial Intelligence, or Physics.`,
      `Strong understanding of statistical parameters and linear algebra structures.`
    ];
    preferredSkills = [
      `Familiarity with ML cloud deployment servers like AWS SageMaker.`,
      `Familiarity with deep learning frameworks like PyTorch.`
    ];
  }

  let stipendText = `Performance-based stipend up to ₹15,000 / month`;
  if (j.salary) {
    stipendText = `Competitive compensation: ${j.salary}`;
  }

  // Application deadline (dynamic mock: 15 days after creation or fixed 30th May 2026)
  const deadlineDate = new Date(new Date(j.createdAt || Date.now()).getTime() + 15 * 24 * 60 * 60 * 1000);
  const deadlineStr = deadlineDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

  return {
    aboutCompany: `${companyName} is dedicated to providing innovative technology solutions and fostering a collaborative, growth-oriented workspace. We encourage students to gain hands-on experience and build professional capabilities.`,
    aboutRole: `The ${roleTitle} will work on real-world software development projects, build and test core system modules, and collaborate with experienced developers on frontend features and API integrations.`,
    responsibilities,
    qualifications,
    requiredSkills: skills,
    preferredSkills,
    benefits,
    stipendText,
    opportunityStatement: `${companyName} is committed to diversity and inclusivity in the workplace. We encourage applications from all qualified individuals.`,
    deadline: deadlineStr
  };
}

export default function JobsPage() {
  const [jobs, setJobs] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: '', location: '', type: 'Full-time', skills: '', description: '', salary: '' });
  const [expandedJobId, setExpandedJobId] = useState(null);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    fetch('/api/company/jobs', { credentials: 'include' })
      .then(r => r.json())
      .then(d => { if (d.success) setJobs(d.jobs); })
      .finally(() => setLoading(false));
  }, []);

  const postJob = async () => {
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/company/jobs', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (data.success) {
        setJobs(j => [data.job, ...j]);
        setForm({ title: '', location: '', type: 'Full-time', skills: '', description: '', salary: '' });
        setShowForm(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteJob = async (id) => {
    await fetch('/api/company/jobs', {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    setJobs(j => j.filter(x => x._id !== id));
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-[860px] space-y-6"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
            Job <span className="gradient-text">Listings</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Post positions — they appear instantly on the student job board to attract top talent.
          </p>
        </div>
        <GradientButton
          onClick={() => setShowForm(!showForm)}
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

      <AnimatePresence initial={false}>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <Card className="border-2 border-brand bg-[#3b82f6]/[0.01] dark:bg-[#8b5cf6]/[0.01] p-6 space-y-5 shadow-glow mb-6">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <h3 className="font-extrabold text-[#0f172a] dark:text-white text-base">New Job Listing</h3>
                <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">Post details</span>
              </div>

              {/* Quick Fill Templates Selector */}
              <div className="space-y-2 pb-2">
                <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                  <Sparkles size={13} className="text-amber-500" /> ⚡ Quick Fill Professional Templates
                </Label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {JOB_TEMPLATES.map((tmpl) => (
                    <button
                      key={tmpl.title}
                      type="button"
                      onClick={() => setForm(tmpl)}
                      className="px-3.5 py-1.5 rounded-full border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 dark:border-slate-800 dark:hover:border-indigo-400 dark:hover:bg-indigo-500/5 text-xs font-bold text-slate-700 dark:text-slate-400 hover:text-blue-600 dark:hover:text-indigo-400 transition-all cursor-pointer select-none"
                    >
                      {tmpl.title.split(' (')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                  <Briefcase size={13} /> Job Title *
                </Label>
                <Input
                  value={form.title}
                  onChange={e => set('title', e.target.value)}
                  placeholder="e.g. Senior Frontend Developer"
                  className="rounded-xl font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                    <MapPin size={13} /> Location
                  </Label>
                  <Input
                    value={form.location}
                    onChange={e => set('location', e.target.value)}
                    placeholder="e.g. Bangalore / Remote"
                    className="rounded-xl font-semibold"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                    <ListCollapse size={13} /> Job Type
                  </Label>
                  <select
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
                  <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                    🔧 Required Skills
                  </Label>
                  <Input
                    value={form.skills}
                    onChange={e => set('skills', e.target.value)}
                    placeholder="React, Node.js, Python..."
                    className="rounded-xl font-semibold"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                    <DollarSign size={13} /> Salary / Package
                  </Label>
                  <Input
                    value={form.salary}
                    onChange={e => set('salary', e.target.value)}
                    placeholder="e.g. ₹12 - ₹18 LPA"
                    className="rounded-xl font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                  📝 Job Description
                </Label>
                <Textarea
                  value={form.description}
                  onChange={e => set('description', e.target.value)}
                  placeholder="Provide details about responsibilities, qualifications, and benefits..."
                  rows={4}
                  className="min-h-[100px] rounded-xl font-semibold text-sm"
                />
              </div>

              <div className="flex gap-2.5 justify-end pt-3 border-t border-slate-100 dark:border-slate-850">
                <button
                  onClick={() => setShowForm(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 border-none cursor-pointer font-bold text-xs text-slate-700 dark:text-slate-300 transition-colors"
                >
                  Cancel
                </button>
                <GradientButton
                  onClick={postJob}
                  disabled={saving || !form.title.trim()}
                  className="px-6 h-10 shadow-md shadow-blue-500/10 font-bold"
                >
                  {saving ? 'Posting...' : 'Post Job'}
                </GradientButton>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Jobs list */}
      {loading ? (
        <div className="p-8 flex flex-col items-center justify-center min-h-[200px] gap-3">
          <div style={{ width: 30, height: 30, border: '3px solid rgba(59, 130, 246, 0.1)', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          <p className="text-slate-400 text-sm">Loading jobs...</p>
        </div>
      ) : jobs.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-slate-200 dark:border-white/10 bg-transparent">
          <div className="w-14 h-14 rounded-full bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400 flex items-center justify-center text-2xl mb-4 shadow-sm">
            💼
          </div>
          <h3 className="font-extrabold text-slate-900 dark:text-slate-100 text-base mb-1.5">No jobs posted yet</h3>
          <p className="text-slate-500 dark:text-slate-400 text-xs max-w-xs leading-relaxed">
            Ready to hire? Click &quot;Post Job&quot; or choose a quick-fill template to list your first open position.
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {jobs.map(j => {
            const isExpanded = expandedJobId === j._id;
            const details = isExpanded ? getStructuredJobDetails(j) : null;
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

                    <div className="flex gap-4 text-xs font-semibold text-slate-400 dark:text-slate-500 flex-wrap">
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
                      <span className="flex items-center gap-1">
                        <Calendar size={13} className="opacity-70" /> Posted {new Date(j.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                    </div>

                    {j.skills && (
                      <div className="flex flex-wrap gap-1 pt-1.5">
                        {j.skills.split(',').map(s => s.trim()).filter(Boolean).map(skill => (
                          <Pill key={skill} variant="neutral" className="text-[10px] px-2 py-0.5 rounded-md font-semibold">
                            {skill}
                          </Pill>
                        ))}
                      </div>
                    )}

                    {j.description && !isExpanded && (
                      <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400 pt-2 whitespace-pre-line">
                        {j.description}
                      </p>
                    )}

                    <button 
                      onClick={() => setExpandedJobId(isExpanded ? null : j._id)}
                      className="mt-3 flex items-center gap-1 text-xs font-extrabold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 transition-all select-none hover:translate-x-0.5"
                    >
                      {isExpanded ? (
                        <>
                          <span>Hide Specs Details</span>
                          <ChevronUp size={13} strokeWidth={2.5} />
                        </>
                      ) : (
                        <>
                          <span>View Full Job Spec (&quot;About the job&quot;)</span>
                          <ChevronDown size={13} strokeWidth={2.5} />
                        </>
                      )}
                    </button>
                  </div>

                  <button
                    onClick={() => deleteJob(j._id)}
                    className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-500 dark:bg-red-500/10 dark:hover:bg-red-500/20 dark:text-red-400 border border-red-100 dark:border-red-550/20 transition-all cursor-pointer shrink-0 mt-0.5 hover:scale-[1.03]"
                    title="Remove Job"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {isExpanded && details && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden border-t border-slate-100 dark:border-slate-800/80 pt-5 space-y-4"
                    >
                      <div className="space-y-4.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-semibold">
                        <div>
                          <h4 className="font-extrabold text-sm text-slate-900 dark:text-white tracking-tight mb-2.5" style={{ fontSize: '15px' }}>About the job</h4>
                          
                          <h5 className="font-black text-xs text-slate-850 dark:text-slate-200 mt-4 mb-1">About the Company</h5>
                          <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed">{details.aboutCompany}</p>
                          
                          {j.description ? (
                            <>
                              <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Job Description</h5>
                              <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed whitespace-pre-line">{j.description}</p>
                            </>
                          ) : (
                            <>
                              <h5 className="font-black text-xs text-slate-850 dark:text-slate-200 mt-4 mb-1">About the Role</h5>
                              <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed">{details.aboutRole}</p>
                              
                              <h5 className="font-black text-xs text-slate-850 dark:text-slate-200 mt-4 mb-1">Responsibilities</h5>
                              <ul className="list-disc list-inside space-y-1 pl-1 text-[13px] text-slate-500 dark:text-slate-405 font-semibold">
                                {details.responsibilities.map((r, idx) => (
                                  <li key={idx} className="leading-relaxed">{r}</li>
                                ))}
                              </ul>
                              
                              <h5 className="font-black text-xs text-slate-850 dark:text-slate-200 mt-4 mb-1">Qualifications</h5>
                              <ul className="list-disc list-inside space-y-1 pl-1 text-[13px] text-slate-500 dark:text-slate-405 font-semibold">
                                {details.qualifications.map((q, idx) => (
                                  <li key={idx} className="leading-relaxed">{q}</li>
                                ))}
                              </ul>
                            </>
                          )}
                          
                          <h5 className="font-black text-xs text-slate-850 dark:text-slate-200 mt-4 mb-1.5">Required Skills</h5>
                          <div className="flex flex-wrap gap-1.5 mt-1 mb-2">
                            {details.requiredSkills.map(s => (
                              <span key={s} className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-100 dark:border-indigo-900/30 rounded-md text-[10px] uppercase tracking-wide">{s}</span>
                            ))}
                          </div>
                          
                          {!j.description && (
                            <>
                              <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Preferred Skills</h5>
                              <ul className="list-disc list-inside space-y-1 pl-1 text-[13px] text-slate-500 dark:text-slate-405 font-semibold">
                                {details.preferredSkills.map((p, idx) => (
                                  <li key={idx} className="leading-relaxed">{p}</li>
                                ))}
                              </ul>
                            </>
                          )}
                          
                          <h5 className="font-black text-xs text-slate-850 dark:text-slate-200 mt-4 mb-1">Pay Range and Compensation Package</h5>
                          <ul className="list-disc list-inside space-y-1 pl-1 text-[13px] text-slate-500 dark:text-slate-405 font-semibold">
                            <li className="leading-relaxed font-bold text-slate-700 dark:text-slate-300">{details.stipendText}</li>
                            {!j.description && details.benefits.map((b, idx) => (
                              <li key={idx} className="leading-relaxed">{b}</li>
                            ))}
                          </ul>
                          
                          <h5 className="font-black text-xs text-slate-850 dark:text-slate-200 mt-4 mb-1">Equal Opportunity Statement</h5>
                          <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed">{details.opportunityStatement}</p>
                          
                          <h5 className="font-black text-xs text-slate-850 dark:text-slate-200 mt-4 mb-1">Application Deadline</h5>
                          <p className="text-[13px] font-black text-indigo-600 dark:text-indigo-400">Application Deadline: {details.deadline}</p>
                          
                          <p className="text-xs font-bold text-slate-400 dark:text-slate-500 mt-5 italic leading-relaxed">Apply now to gain hands-on experience and grow your career in software development.</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Card>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
