'use client';
import { useState, useEffect } from 'react';
import { ErrorCard } from '@/components/ui/error-card';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { Pill } from '@/components/ui/Pill';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, MapPin, Briefcase, Calendar, CheckCircle2, X, DollarSign, Bookmark, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react';

const LOGO_COLORS = {
  S: '#635bff',
  R: '#2563eb',
  G: '#ea4335',
  V: '#000000',
  M: '#00a4ef',
  A: '#0052cc'
};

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

  // Application deadline (dynamic mock: 15 days after creation)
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

export default function JobBoardPage() {
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState(null);
  const [applied, setApplied] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [loading, setLoad] = useState(true);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('browse');
  const [typeFilter, setTypeFilter] = useState('All');
  const [applyingTo, setApplyingTo] = useState(null);
  const [message, setMessage] = useState('');
  const [expandedJobId, setExpandedJobId] = useState(null);
  const [submitting, setSubmit] = useState(false);
  const [toast, setToast] = useState('');

  const load = () => {
    setLoad(true);
    Promise.all([
      fetch('/api/jobs').then(r => r.json()),
      fetch('/api/jobs/apply', { credentials: 'include' }).then(r => r.json()),
    ])
      .then(([j, a]) => {
        if (j.success) setJobs(j.jobs);
        if (a.success) {
          setMyApps(a.applications);
          setApplied(a.applications.map(x => x.job?._id?.toString() || x.job?.toString()));
        }
      })
      .catch(() => setError('Failed to load jobs.'))
      .finally(() => setLoad(false));
  };

  useEffect(() => {
    load();
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const applyJob = async (jobId) => {
    setSubmit(true);
    const res = await fetch('/api/jobs/apply', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, message })
    });
    const data = await res.json();
    if (data.success) {
      setApplied(a => [...a, jobId]);
      setJobs(js => js.map(j => j._id === jobId ? { ...j, applicants: (j.applicants || 0) + 1 } : j));
      const job = jobs.find(j => j._id === jobId);
      setMyApps(a => [{ _id: Date.now(), job: job, status: 'applied', createdAt: new Date() }, ...a]);
      showToast('Application submitted!');
      setApplyingTo(null);
      setMessage('');
    } else {
      showToast(data.message);
    }
    setSubmit(false);
  };

  const statusVariant = (status) => {
    switch (status) {
      case 'shortlisted': return 'success';
      case 'reviewed': return 'warning';
      case 'rejected': return 'danger';
      case 'applied':
      default: return 'info';
    }
  };

  const filtered = jobs.filter(j => {
    const term = search.toLowerCase();
    const matchesSearch = !search ||
      j.title?.toLowerCase().includes(term) ||
      j.companyName?.toLowerCase().includes(term) ||
      j.skills?.toLowerCase().includes(term);

    const matchesType = typeFilter === 'All' ||
      j.type?.toLowerCase().replace('-', '') === typeFilter.toLowerCase().replace('-', '');

    return matchesSearch && matchesType;
  });

  const remoteCount = jobs.filter(j => (j.location || '').toLowerCase().includes('remote')).length;
  const topSkills = [...new Set(jobs.flatMap(j => (j.skills || '').split(',').map(s => s.trim()).filter(Boolean)))].slice(0, 8);

  const getCompanyLogoChar = (name) => {
    return (name || 'J').trim().charAt(0).toUpperCase();
  };

  const getLogoColor = (char) => {
    return LOGO_COLORS[char] || '#6366f1';
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {toast && (
        <div className="fixed top-5 right-5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-5 py-3 rounded-xl text-xs font-bold z-[9999] shadow-xl flex items-center gap-2 border border-slate-800 dark:border-slate-200">
          <CheckCircle2 size={14} className="text-emerald-500" />
          {toast}
        </div>
      )}

      {/* Modal Application Form */}
      <AnimatePresence>
        {applyingTo && (
          <div className="fixed inset-0 bg-slate-950/40 dark:bg-slate-950/60 backdrop-blur-sm z-[1000] flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl relative"
            >
              <button
                onClick={() => {
                  setApplyingTo(null);
                  setMessage('');
                }}
                className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 dark:text-slate-550"
              >
                <X size={16} />
              </button>
              <h3 className="font-extrabold text-xl text-slate-900 dark:text-white mb-1.5">Apply for this Job</h3>
              <p className="text-xs text-slate-500 dark:text-slate-450 mb-5 font-semibold">
                {jobs.find(j => j._id === applyingTo)?.title} at <span className="gradient-text font-bold">{jobs.find(j => j._id === applyingTo)?.companyName}</span>
              </p>
              
              <div className="space-y-4 mb-6">
                <div>
                  <label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider block mb-1.5">Cover Note (optional)</label>
                  <textarea
                    value={message}
                    onChange={e => setMessage(e.target.value)}
                    rows={4}
                    placeholder="Introduce yourself briefly and explain why you're a great fit..."
                    className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-sm text-[#0f172a] dark:text-slate-200 bg-white dark:bg-slate-950 outline-none resize-none focus:ring-2 focus:ring-indigo-200 focus:border-[#3b82f6]"
                  />
                </div>
              </div>
              
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setApplyingTo(null);
                    setMessage('');
                  }}
                  className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold transition-all border border-transparent"
                >
                  Cancel
                </button>
                <GradientButton
                  onClick={() => applyJob(applyingTo)}
                  disabled={submitting}
                  className="flex-[2] py-3 text-sm font-bold"
                >
                  {submitting ? 'Submitting...' : 'Submit Application'}
                </GradientButton>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
            Job <span className="gradient-text">Board</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Live openings posted by partner companies. Apply directly with one click.
          </p>
        </div>

        {/* Navigation tabs */}
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl border border-slate-200/50 dark:border-slate-800/40 w-fit">
          {[
            ['browse', 'Browse Jobs'],
            ['myapps', `Applications (${myApps.length})`]
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all ${
                tab === key
                  ? "bg-white dark:bg-slate-900 text-[#3b82f6] shadow-sm"
                  : "text-slate-555 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'browse' ? (
        <div className="grid grid-cols-12 gap-6">
          {/* Left panel: Filters + Listings */}
          <div className="col-span-12 lg:col-span-8 space-y-5">
            {/* Filter controls */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search roles or companies..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200 placeholder:text-[#94a3b8]"
                  style={{ borderColor: 'rgba(0,0,0,0.07)' }}
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {['All', 'Full-time', 'Internship', 'Contract'].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTypeFilter(t)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border shrink-0 ${
                      typeFilter === t
                        ? 'bg-indigo-50 dark:bg-indigo-950/30 text-[#4f46e5] border-indigo-200 dark:border-indigo-900'
                        : 'text-[#475569] dark:text-slate-400 bg-white dark:bg-slate-900 hover:bg-slate-50 border-slate-100 dark:border-slate-800'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid listings */}
            {error ? (
              <ErrorCard message={error} onRetry={() => { setError(null); load(); }} />
            ) : loading ? (
              <div className="text-center py-16 text-slate-450 dark:text-slate-500 font-semibold">Loading jobs...</div>
            ) : filtered.length === 0 ? (
              <Card className="py-16 text-center border-2 border-dashed border-slate-200 dark:border-slate-800">
                <div className="flex justify-center mb-4">
                  <div className="w-14 h-14 rounded-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center border border-slate-100 dark:border-slate-850">
                    <Search className="w-6 h-6 text-slate-400" />
                  </div>
                </div>
                <h3 className="font-extrabold text-slate-900 dark:text-white mb-2">No roles found</h3>
                <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold">Please adjust your search criteria or check back later.</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filtered.map((j) => {
                  const logoChar = getCompanyLogoChar(j.companyName);
                  const logoBg = getLogoColor(logoChar);
                  const alreadyApplied = applied.includes(j._id?.toString());
                  const isExpanded = expandedJobId === j._id;
                  const details = isExpanded ? getStructuredJobDetails(j) : null;
                  return (
                    <Card key={j._id} hover className="relative flex flex-col justify-between overflow-hidden">
                      <button className="absolute top-4 right-4 w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-[#94a3b8]">
                        <Bookmark size={16} />
                      </button>

                      <div>
                        {/* Company Logo Header */}
                        <div className="flex items-start gap-3.5 mb-4">
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                            style={{ background: logoBg }}
                          >
                            {logoChar}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-[15px] font-bold text-[#0f172a] dark:text-white truncate">
                              {j.title}
                            </h3>
                            <p className="text-[13px] text-[#a855f7] font-semibold truncate">
                              {j.companyName}
                            </p>
                          </div>
                        </div>

                        {/* Badges / Metadata */}
                        <div className="flex items-center gap-3.5 mb-3 text-[12px] text-[#94a3b8] flex-wrap font-semibold">
                          {j.location && (
                            <span className="flex items-center gap-1">
                              <MapPin size={12} /> {j.location}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <Briefcase size={12} /> {j.type}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar size={12} /> {new Date(j.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                          </span>
                        </div>

                        {/* Description */}
                        {j.description && !isExpanded && (
                          <p className="text-xs text-[#475569] dark:text-slate-455 mb-3.5 line-clamp-2 leading-relaxed font-semibold">
                            {j.description}
                          </p>
                        )}

                        {/* Skills */}
                        {j.skills && (
                          <div className="flex flex-wrap gap-1 mb-4">
                            {j.skills.split(',').slice(0, 3).map((s) => (
                              <Pill key={s} variant="muted">
                                {s.trim()}
                              </Pill>
                            ))}
                          </div>
                        )}

                        <button 
                          onClick={() => setExpandedJobId(isExpanded ? null : j._id)}
                          className="mb-4 flex items-center gap-1 text-xs font-extrabold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 transition-all select-none hover:translate-x-0.5"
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

                      <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div>
                          <span className="text-sm font-bold text-[#0f172a] dark:text-slate-200">
                            {j.salary || 'LPA Competitive'}
                          </span>
                          <span className="ml-2 text-[11px] font-semibold text-emerald-500">
                            {alreadyApplied ? 'Applied' : '92% match'}
                          </span>
                        </div>

                        {alreadyApplied ? (
                          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/35 px-3 py-1.5 rounded-lg uppercase tracking-wide">
                            Applied
                          </span>
                        ) : (
                          <GradientButton
                            onClick={() => setApplyingTo(j._id)}
                            size="sm"
                            className="px-4 py-2 text-xs font-bold"
                          >
                            Apply <ExternalLink size={12} />
                          </GradientButton>
                        )}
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
                                
                                <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">About the Company</h5>
                                <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed">{details.aboutCompany}</p>
                                
                                {j.description ? (
                                  <>
                                    <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Job Description</h5>
                                    <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed whitespace-pre-line">{j.description}</p>
                                  </>
                                ) : (
                                  <>
                                    <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">About the Role</h5>
                                    <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed">{details.aboutRole}</p>
                                    
                                    <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Responsibilities</h5>
                                    <ul className="list-disc list-inside space-y-1 pl-1 text-[13px] text-slate-500 dark:text-slate-405 font-semibold">
                                      {details.responsibilities.map((r, idx) => (
                                        <li key={idx} className="leading-relaxed">{r}</li>
                                      ))}
                                    </ul>
                                    
                                    <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Qualifications</h5>
                                    <ul className="list-disc list-inside space-y-1 pl-1 text-[13px] text-slate-500 dark:text-slate-405 font-semibold">
                                      {details.qualifications.map((q, idx) => (
                                        <li key={idx} className="leading-relaxed">{q}</li>
                                      ))}
                                    </ul>
                                  </>
                                )}
                                
                                <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1.5">Required Skills</h5>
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
                                
                                <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Pay Range and Compensation Package</h5>
                                <ul className="list-disc list-inside space-y-1 pl-1 text-[13px] text-slate-500 dark:text-slate-405 font-semibold">
                                  <li className="leading-relaxed font-bold text-slate-700 dark:text-slate-300">{details.stipendText}</li>
                                  {!j.description && details.benefits.map((b, idx) => (
                                    <li key={idx} className="leading-relaxed">{b}</li>
                                  ))}
                                </ul>
                                
                                <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Equal Opportunity Statement</h5>
                                <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed">{details.opportunityStatement}</p>
                                
                                <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Application Deadline</h5>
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
          </div>

          {/* Right panel: Widgets */}
          <div className="col-span-12 lg:col-span-4 space-y-6">
            {/* Snapshot */}
            <div className="p-6 bg-gradient-to-br from-[#0c1328] to-[#1e1030] dark:from-[#080d1e] dark:to-[#170926] text-white rounded-3xl border border-white/5 shadow-xl space-y-5">
              <div className="text-[10px] font-black uppercase tracking-wider text-purple-200">Market Snapshot</div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  ['Open Roles', jobs.length],
                  ['Applied', myApps.length],
                  ['Remote', remoteCount],
                  ['Core Skills', topSkills.length]
                ].map(([label, value]) => (
                  <div key={label} className="p-3 bg-white/5 border border-white/10 rounded-2xl">
                    <div className="text-2xl font-black tracking-tight leading-none">{value}</div>
                    <div className="text-[11px] text-slate-400 font-semibold mt-1.5">{label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Top Skills */}
            <Card hover>
              <div className="font-extrabold text-slate-900 dark:text-white text-sm mb-3.5">Top skills hiring teams want</div>
              <div className="flex gap-1.5 flex-wrap">
                {topSkills.map((skill) => (
                  <span
                    key={skill}
                    className="px-2.5 py-1 bg-blue-50 dark:bg-blue-950/30 border border-blue-100/50 dark:border-blue-900/30 rounded-full text-xs font-bold text-[#3b82f6] dark:text-blue-400"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </Card>

            {/* Tips */}
            <Card hover className="bg-slate-50/50 dark:bg-slate-900/10">
              <div className="font-extrabold text-[#94a3b8] text-[10px] uppercase tracking-wider mb-3">Quick Prep Tips</div>
              <div className="space-y-3">
                {[
                  'Keep your resume ATS-friendly and role-specific.',
                  'Mention one strong project or measurable result in your cover note.',
                  'Practice 2 behavioural stories before recruiter calls.'
                ].map((tip, i) => (
                  <div
                    key={i}
                    className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-semibold"
                  >
                    {tip}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto">
          {myApps.length === 0 ? (
            <Card className="py-16 text-center border-2 border-dashed border-slate-200 dark:border-slate-800">
              <div className="flex justify-center mb-4">
                <div className="w-14 h-14 rounded-full bg-slate-55/10 dark:bg-slate-950 flex items-center justify-center border border-slate-100 dark:border-slate-850">
                  <Briefcase className="w-6 h-6 text-slate-400" />
                </div>
              </div>
              <h3 className="font-extrabold text-slate-900 dark:text-white mb-2">No applications yet</h3>
              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mb-6">Browse jobs and click &quot;Apply Now&quot; to submit applications.</p>
              <GradientButton onClick={() => setTab('browse')} size="md" className="mx-auto px-6 font-bold shadow-md shadow-blue-500/10">
                Browse Jobs →
              </GradientButton>
            </Card>
          ) : (
            <div className="space-y-3.5">
              {myApps.map((app, i) => {
                const j = app.job;
                if (!j) return null;
                const logoChar = getCompanyLogoChar(j.companyName);
                const logoBg = getLogoColor(logoChar);
                const isExpanded = expandedJobId === app._id;
                const details = isExpanded ? getStructuredJobDetails(j) : null;
                return (
                  <Card key={app._id || i} hover className="relative flex flex-col justify-between overflow-hidden">
                    <div>
                      {/* Company Logo Header */}
                      <div className="flex items-start gap-3.5 mb-4">
                        <div
                          className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
                          style={{ background: logoBg }}
                        >
                          {logoChar}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-bold text-[#0f172a] dark:text-white truncate">
                            {j.title}
                          </h3>
                          <p className="text-[13px] text-[#a855f7] font-semibold truncate">
                            {j.companyName}
                          </p>
                        </div>
                      </div>

                      {/* Badges / Metadata */}
                      <div className="flex items-center gap-3.5 mb-3 text-[12px] text-[#94a3b8] flex-wrap font-semibold">
                        <span>Applied {new Date(app.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                        {j.location && (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-1">
                              <MapPin size={12} /> {j.location}
                            </span>
                          </>
                        )}
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Briefcase size={12} /> {j.type}
                        </span>
                      </div>

                      {/* Description */}
                      {j.description && !isExpanded && (
                        <p className="text-xs text-[#475569] dark:text-slate-455 mb-3.5 line-clamp-2 leading-relaxed font-semibold">
                          {j.description}
                        </p>
                      )}

                      {/* Skills */}
                      {j.skills && !isExpanded && (
                        <div className="flex flex-wrap gap-1 mb-4">
                          {j.skills.split(',').slice(0, 3).map((s) => (
                            <Pill key={s} variant="muted">
                              {s.trim()}
                            </Pill>
                          ))}
                        </div>
                      )}

                      <button 
                        onClick={() => setExpandedJobId(isExpanded ? null : app._id)}
                        className="mb-4 flex items-center gap-1 text-xs font-extrabold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 transition-all select-none hover:translate-x-0.5"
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

                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-sm font-bold text-[#0f172a] dark:text-slate-200">
                          {j.salary || 'LPA Competitive'}
                        </span>
                      </div>
                      <Pill variant={statusVariant(app.status)} size="sm">
                        {app.status}
                      </Pill>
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
                              
                              <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">About the Company</h5>
                              <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed">{details.aboutCompany}</p>
                              
                              {j.description ? (
                                <>
                                  <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Job Description</h5>
                                  <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed whitespace-pre-line">{j.description}</p>
                                </>
                              ) : (
                                <>
                                  <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">About the Role</h5>
                                  <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed">{details.aboutRole}</p>
                                  
                                  <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Responsibilities</h5>
                                  <ul className="list-disc list-inside space-y-1 pl-1 text-[13px] text-slate-500 dark:text-slate-405 font-semibold">
                                    {details.responsibilities.map((r, idx) => (
                                      <li key={idx} className="leading-relaxed">{r}</li>
                                    ))}
                                  </ul>
                                  
                                  <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Qualifications</h5>
                                  <ul className="list-disc list-inside space-y-1 pl-1 text-[13px] text-slate-500 dark:text-slate-405 font-semibold">
                                    {details.qualifications.map((q, idx) => (
                                      <li key={idx} className="leading-relaxed">{q}</li>
                                    ))}
                                  </ul>
                                </>
                              )}
                              
                              <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1.5">Required Skills</h5>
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
                              
                              <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Pay Range and Compensation Package</h5>
                              <ul className="list-disc list-inside space-y-1 pl-1 text-[13px] text-slate-500 dark:text-slate-405 font-semibold">
                                <li className="leading-relaxed font-bold text-slate-700 dark:text-slate-300">{details.stipendText}</li>
                                {!j.description && details.benefits.map((b, idx) => (
                                  <li key={idx} className="leading-relaxed">{b}</li>
                                ))}
                              </ul>
                              
                              <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Equal Opportunity Statement</h5>
                              <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-405 leading-relaxed">{details.opportunityStatement}</p>
                              
                              <h5 className="font-black text-xs text-slate-850 dark:text-slate-205 mt-4 mb-1">Application Deadline</h5>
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
        </div>
      )}
    </motion.div>
  );
}
