'use client';
import { listingState, missingProfileFields } from '@/lib/hiring';
import { useSearchParams } from 'next/navigation';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { CountUp } from '@/components/ui/count-up';
import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { Pill } from '@/components/ui/Pill';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { ProfileAvatar } from '@/components/ui/profile-avatar';
import { ProfilePhotoPicker } from '@/components/ui/profile-photo-picker';
import { motion } from 'framer-motion';
import { 
  Building2, Mail, Globe, MapPin, Linkedin, Sparkles, 
  Users, FileText, Edit, Calendar, Phone, ArrowUpRight, 
  AlertCircle, AlertTriangle 
} from 'lucide-react';

const INDUSTRIES = [
  'Technology',
  'Finance & Fintech',
  'E-Commerce',
  'Healthcare',
  'Education',
  'Gaming',
  'Consulting',
  'Manufacturing',
  'Media & Entertainment',
  'Other'
];
const SIZES = ['1-10', '11-50', '51-200', '201-500', '501-2000', '2000+'];

const TABS = [
  { id: 'personal', label: 'Company Info' },
  { id: 'professional', label: 'Industry & Size' },
  { id: 'links', label: 'Links & Social' },
];

export default function CompanyProfilePage() {
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('personal');
  const params = useSearchParams();
  const [editing, setEditing] = useState(params.get('edit') === '1');

  // Stats derived from profile
  const [jobs, setJobs] = useState([]);
  const [applicants, setApplicants] = useState([]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setLoadFailed(false);
    setLoading(true);
    Promise.all([
      fetch('/api/users/profile', { credentials: 'include', cache: 'no-store' }).then(r => r.json()),
      fetch('/api/company/jobs', { credentials: 'include' }).then(r => r.json()),
      fetch('/api/company/applicants', { credentials: 'include' }).then(r => r.json()),
    ]).then(([userRes, jobsRes, applicantsRes]) => {
      if (!userRes.success || !userRes.user || !jobsRes.success || !applicantsRes.success) return setLoadFailed(true);
      if (userRes.success) {
        setUser(userRes.user);
        setForm(userRes.user);
      }
      if (jobsRes.success) setJobs(jobsRes.jobs || []);
      if (applicantsRes.success) setApplicants(applicantsRes.applications || []);
    }).catch(() => setLoadFailed(true)).finally(() => setLoading(false));
  }, [attempt]);

  const saveProfile = async () => {
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      // Only send fields the API schema accepts (avoids 'Unrecognized key' errors)
      const { 
        name, phone, city, bio, profilePhoto, linkedin, github, portfolio,
        companyName, companyWebsite, companySize, industry, companyDescription
      } = form;
      const payload = { 
        name, phone, city, bio, profilePhoto, linkedin, github, portfolio,
        companyName, companyWebsite, companySize, industry, companyDescription
      };
      const res = await fetch('/api/users/profile', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        setForm(data.user);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('prepedge:user-updated', { detail: data.user }));
        }
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
        setEditing(false);
      } else {
        setError(data.message || 'Failed to save');
      }
    } catch {
      setError('Network error. Try again.');
    }
    setSaving(false);
  };

  if (loadFailed) return <ErrorCard message="We couldn’t load your profile." onRetry={() => setAttempt(n => n + 1)} />;
  if (loading) return <SkeletonCard label="Loading profile" />;

  // Calculate statistics
  const active = jobs.filter(j => listingState(j) === 'Active');
  const activeJobs = active.length;
  const totalApplicants = applicants.length;
  const shortlistedCount = applicants.filter(a => a.status === 'shortlisted').length;

  const isProfileComplete = missingProfileFields(user).length === 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
            Company <span className="gradient-text">{editing ? 'Settings' : 'Overview'}</span>
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {editing ? 'Modify your corporate profile and contact channels' : 'Showcase your company logo, active positions, and workspace culture'}
          </p>
        </div>

        <GradientButton
          onClick={() => setEditing(!editing)}
          size="sm"
          className="shadow-md shadow-blue-500/10 gap-1.5"
        >
          {editing ? (
            <>Cancel Edit</>
          ) : (
            <>
              <Edit size={14} />
              Edit Profile
            </>
          )}
        </GradientButton>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-negative text-sm rounded-xl px-4 py-3 font-semibold">
          <AlertTriangle size={15} /> Warning: {error}
        </div>
      )}

      {!editing ? (
        <div className="grid grid-cols-12 gap-6">
          {/* Left panel: Company Logo & Info Card */}
          <div className="col-span-12 lg:col-span-4 space-y-5">
            <Card className="flex flex-col items-center text-center">
              <div className="relative mb-4">
                <ProfileAvatar src={user.profilePhoto} name={user.companyName || user.name} className="w-24 h-24 flex-shrink-0 text-2xl" square />
              </div>
              <h2 className="text-xl font-bold text-[#0f172a] dark:text-white leading-tight">
                {user.companyName || user.name || 'Company Name'}
              </h2>
              <p className="text-[13px] text-muted-foreground mt-1 font-semibold">
                {user.industry || 'Industry not specified'}
              </p>
              
              <Pill variant={isProfileComplete ? 'success' : 'info'} className="mt-2.5">
                {isProfileComplete ? 'COMPLETED PROFILE' : 'INCOMPLETE PROFILE'}
              </Pill>

              <div className="w-full mt-5 space-y-3 text-left border-t border-slate-100 dark:border-slate-800 pt-4 text-xs font-semibold text-muted-foreground">
                <div className="flex items-center gap-2.5">
                  <Mail size={14} className="text-muted-foreground" />
                  <span className="truncate">{user.email}</span>
                </div>
                {user.phone && (
                  <div className="flex items-center gap-2.5">
                    <Phone size={14} className="text-muted-foreground" />
                    <span>{user.phone}</span>
                  </div>
                )}
                <div className="flex items-center gap-2.5">
                  <MapPin size={14} className="text-muted-foreground" />
                  <span>{user.city || 'Headquarters unspecified'}</span>
                </div>
                {user.companySize && (
                  <div className="flex items-center gap-2.5">
                    <Users size={14} className="text-muted-foreground" />
                    <span>{user.companySize} employees</span>
                  </div>
                )}
                <div className="flex items-center gap-2.5">
                  <Calendar size={14} className="text-muted-foreground" />
                  <span>{user.createdAt ? 'Joined ' + new Date(user.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : 'Join date unavailable'}</span>
                </div>
                {user.companyWebsite && (
                  <div className="flex items-center gap-2.5">
                    <Globe size={14} className="text-muted-foreground" />
                    <a href={user.companyWebsite.startsWith('http') ? user.companyWebsite : `https://${user.companyWebsite}`} target="_blank" rel="noreferrer" className="hover:underline text-info-strong truncate">
                      {user.companyWebsite.replace('https://', '').replace('www.', '')}
                    </a>
                  </div>
                )}
                {user.linkedin && (
                  <div className="flex items-center gap-2.5">
                    <Linkedin size={14} className="text-muted-foreground" />
                    <a href={user.linkedin.startsWith('http') ? user.linkedin : `https://${user.linkedin}`} target="_blank" rel="noreferrer" className="hover:underline text-info-strong truncate">
                      {user.linkedin.replace('https://', '').replace('www.', '')}
                    </a>
                  </div>
                )}
              </div>
            </Card>

            {/* Core Sectors */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-3">Industry Segments</h3>
              <div className="flex flex-wrap gap-1.5">
                {user.industry ? (
                  <Pill variant="info">{user.industry}</Pill>
                ) : (
                  <span className="text-xs text-muted-foreground">Choose your industry in Edit Profile.</span>
                )}
              </div>
            </Card>
          </div>

          {/* Right panel: Stats and progress */}
          <div className="col-span-12 lg:col-span-8 space-y-5">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                { label: 'Active Jobs', value: activeJobs, color: 'var(--meter-blue)' },
                { label: 'Applicants', value: totalApplicants, color: 'var(--meter-green)' },
                { label: 'Shortlisted', value: shortlistedCount, color: 'var(--meter-purple)' },
                { label: 'Total Posted', value: jobs.filter(job => !job.isDraft).length, color: 'var(--meter-amber)' }
              ].map(s => (
                <Card key={s.label} hover>
                  <div className="text-[28px] font-bold" style={{ color: s.color }}>
                    <CountUp value={s.value} />
                  </div>
                  <div className="text-[11px] font-semibold uppercase text-muted-foreground tracking-wide mt-1">
                    {s.label}
                  </div>
                </Card>
              ))}
            </div>

            {/* About / Description block */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-3">About the Company</h3>
              {user.companyDescription?.trim() ? (
                <div className="text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300 bg-[#f8fafc] dark:bg-slate-900/60 p-4 rounded-xl border border-slate-100 dark:border-slate-800 font-semibold relative whitespace-pre-wrap">
                  {user.companyDescription}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground py-6 flex flex-col items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl gap-2">
                  <AlertCircle size={20} className="text-caution" />
                  <span>Explain values, stack, office culture, work setup, and exciting challenges you&apos;re solving.</span>
                  <button onClick={() => { setActiveTab('personal'); setEditing(true); }} className="text-xs font-semibold text-info-strong hover:underline">Add description now</button>
                </div>
              )}
            </Card>

            {/* Active Jobs Overview */}
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#0f172a] dark:text-white flex items-center gap-1.5">
                  <Building2 size={16} className="text-info-strong" /> Active Job Postings
                </h3>
                <span className="text-xs font-bold text-muted-foreground">{activeJobs} positions active</span>
              </div>
              
              {!activeJobs ? (
                <EmptyState compact title="No active listings" description="Your open positions will appear here." />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {active.slice(0, 3).map((job) => (
                    <div key={job._id} className="py-3 flex items-center justify-between first:pt-0 last:pb-0">
                      <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{job.title}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">{job.location || 'Remote'} · {job.type}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Pill variant="success">Active</Pill>
                        <span className="text-xs font-semibold text-muted-foreground">({job.applicants || 0} candidates)</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex gap-1 bg-slate-100 dark:bg-slate-950 p-1.5 rounded-2xl border border-slate-200/50 dark:border-slate-800/40">
            {TABS.map(t => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all",
                  activeTab === t.id
                    ? "bg-white dark:bg-slate-900 text-info-strong shadow-sm"
                    : "text-muted-foreground hover:text-slate-700 dark:text-muted-foreground dark:hover:text-slate-200"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Card>
            <div className="space-y-6">
              {activeTab === 'personal' && (
                <>
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Company Details</h3>
                  </div>
                  
                  <ProfilePhotoPicker
                    value={form.profilePhoto}
                    onChange={(value, nextUser) => {
                      set('profilePhoto', value);
                      if (nextUser) setUser(nextUser);
                    }}
                    name={form.companyName || user.name}
                    square
                    title="Company Logo / Avatar"
                    description="Your logo appears on the company dashboard and in your account menu."
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="company-name" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                        <Building2 size={13} /> Company Name
                      </Label>
                      <Input id="company-name"
                        value={form.companyName || ''} 
                        onChange={e => set('companyName', e.target.value)} 
                        placeholder="Acme Technologies Pvt. Ltd."
                        className="rounded-xl font-semibold" 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="contact-email-address" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                        <Mail size={13} /> Contact Email Address
                      </Label>
                      <Input id="contact-email-address"
                        value={user.email} 
                        disabled 
                        className="opacity-50 cursor-not-allowed rounded-xl font-semibold bg-slate-50 dark:bg-white/5" 
                      />
                      <p className="text-[11px] text-muted-foreground font-semibold pl-1">Email cannot be changed</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="contact-number" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                        <Phone size={13} /> Contact Number
                      </Label>
                      <Input id="contact-number"
                        value={form.phone || ''} 
                        onChange={e => set('phone', e.target.value)} 
                        placeholder="e.g. +91 9999999999" 
                        className="rounded-xl font-semibold" 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="headquarter-city-location" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                        <MapPin size={13} /> Headquarter City Location
                      </Label>
                      <Input id="headquarter-city-location"
                        value={form.city || ''} 
                        onChange={e => set('city', e.target.value)} 
                        placeholder="e.g. Bangalore, Mumbai" 
                        className="rounded-xl font-semibold" 
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="about-the-company" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                      <FileText size={13} /> About the Company
                    </Label>
                    <Textarea id="about-the-company"
                      value={form.companyDescription || ''} 
                      onChange={e => set('companyDescription', e.target.value)} 
                      placeholder="Tell candidates about your company values, stack, office culture, work setup..." 
                      className="min-h-[100px] rounded-xl font-semibold text-sm" 
                    />
                  </div>
                </>
              )}

              {activeTab === 'professional' && (
                <>
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Sectors & Sizing</h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="industry-sectors" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                        <Sparkles size={13} /> Industry Sectors
                      </Label>
                      <select id="industry-sectors"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-sm font-semibold text-[#0f172a] dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        value={form.industry || 'Technology'}
                        onChange={e => set('industry', e.target.value)}
                      >
                        {INDUSTRIES.map(i => <option key={i}>{i}</option>)}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="company-size" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                        <Users size={13} /> Company Size
                      </Label>
                      <select id="company-size"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-sm font-semibold text-[#0f172a] dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        value={form.companySize || '11-50'}
                        onChange={e => set('companySize', e.target.value)}
                      >
                        {SIZES.map(s => <option key={s} value={s}>{s} employees</option>)}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'links' && (
                <>
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Corporate Links</h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="website-link" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                        <Globe size={13} /> Website Link
                      </Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"><Globe size={14} /></span>
                        <Input id="website-link"
                          value={form.companyWebsite || ''} 
                          onChange={e => set('companyWebsite', e.target.value)} 
                          placeholder="https://yourcompany.com" 
                          className="pl-10 rounded-xl font-semibold" 
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="linkedin-or-careers-link" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                        <Linkedin size={13} /> LinkedIn or Careers Link
                      </Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"><Linkedin size={14} /></span>
                        <Input id="linkedin-or-careers-link"
                          value={form.linkedin || ''} 
                          onChange={e => set('linkedin', e.target.value)} 
                          placeholder="https://linkedin.com/company/username" 
                          className="pl-10 rounded-xl font-semibold" 
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-positive">
                  {saved && 'Changes saved successfully!'}
                </span>
                <GradientButton 
                  onClick={saveProfile} 
                  disabled={saving} 
                  className="px-6 h-11 shadow-md shadow-blue-500/10 font-bold"
                >
                  {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Changes'}
                </GradientButton>
              </div>
            </div>
          </Card>
        </div>
      )}
    </motion.div>
  );
}
