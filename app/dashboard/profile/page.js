'use client';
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
import { Mail, MapPin, Calendar, Github, Linkedin, Globe, Edit, Save, Award } from 'lucide-react';
import { SkillBreakdown } from '@/components/ui/skill-breakdown';

const ROLES = [
  'Frontend Developer',
  'Backend Engineer',
  'Full Stack Developer',
  'Data Scientist',
  'ML Engineer',
  'DevOps Engineer',
  'Android Developer',
  'Cloud Architect',
  'Product Manager',
  'System Design'
];
const EXP = ['Fresher', '0-1 years', '1-2 years', '2-4 years', '4-6 years', '6+ years'];
const YEARS = ['2022', '2023', '2024', '2025', '2026', '2027', '2028', '2029', '2030'];

const TABS = [
  { id: 'personal', label: 'Personal Info' },
  { id: 'professional', label: 'Professional' },
  { id: 'links', label: 'Links & Social' },
];

export default function ProfilePage() {
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [activeTab, setActiveTab] = useState('personal');
  const [editing, setEditing] = useState(false);
  const [analytics, setAnalytics] = useState(null);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setLoadFailed(false);
    Promise.all([
      fetch('/api/users/profile', { credentials: 'include', cache: 'no-store' }).then(r => r.json()),
      fetch('/api/analytics/overview', { credentials: 'include' }).then(r => r.json())
    ]).then(([profileData, analyticsData]) => {
      if (!profileData.success || !profileData.user) return setLoadFailed(true);
      if (profileData.success) {
        setUser(profileData.user);
        setForm(profileData.user);
      }
      if (analyticsData.success) {
        setAnalytics(analyticsData);
      }
    }).catch(() => setLoadFailed(true));
  }, [attempt]);

  const saveProfile = async () => {
    setSaving(true);
    try {
      // Only send fields the API schema accepts (avoids 'Unrecognized key' errors)
      const {
        name, phone, city, bio, profilePhoto, linkedin, github, portfolio,
        role, experience, college, degree, graduationYear, skills, targetCompanies
      } = form;
      const payload = {
        name, phone, city, bio, profilePhoto, linkedin, github, portfolio,
        role, experience, college, degree, graduationYear, skills, targetCompanies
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
      }
    } catch (err) {
      console.error("Failed to save profile:", err);
    } finally {
      setSaving(false);
    }
  };

  if (loadFailed) return <ErrorCard message="We couldn’t load your profile." onRetry={() => setAttempt(n => n + 1)} />;
  if (!user) return <SkeletonCard label="Loading profile" />;

  const userInitials = user.name?.split(' ').map(n => n.charAt(0)).join('').toUpperCase().slice(0, 2) || 'RM';
  const parsedSkills = typeof form.skills === 'string' 
    ? form.skills.split(',').map(s => s.trim()).filter(Boolean) 
    : Array.isArray(form.skills) ? form.skills : [];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#0f172a] dark:text-white leading-tight">
            Profile <span className="gradient-text">{editing ? 'Settings' : 'Overview'}</span>
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {editing ? 'Modify your account details and preferences' : 'View your profile progress and streaks'}
          </p>
        </div>

        <GradientButton
          onClick={() => {
            if (editing) {
              setEditing(false);
            } else {
              setEditing(true);
            }
          }}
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

      {!editing ? (
        <div className="grid grid-cols-12 gap-6">
          {/* Left panel: Profile Card */}
          <div className="col-span-12 lg:col-span-4 space-y-5">
            <Card className="flex flex-col items-center text-center">
              <div className="relative mb-4">
                <ProfileAvatar src={user.profilePhoto} name={user.name} className="w-24 h-24 flex-shrink-0 text-2xl" />
              </div>
              <h2 className="text-xl font-bold text-[#0f172a] dark:text-white leading-tight">{user.name}</h2>
              <p className="text-[13px] text-muted-foreground mt-1 font-semibold">
                {user.role || 'Software Student'} · {user.college || 'PrepEdge'}
              </p>
              <Pill variant={(user.planSummary?.plan || 'free') === 'free' ? 'info' : 'success'} className="mt-2.5">
                {(user.planSummary?.plan || 'free').toUpperCase()} Tier
              </Pill>

              <div className="w-full mt-5 space-y-3 text-left border-t border-slate-100 dark:border-slate-800 pt-4 text-xs font-semibold text-muted-foreground">
                <div className="flex items-center gap-2.5">
                  <Mail size={14} className="text-muted-foreground" />
                  <span className="truncate">{user.email}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin size={14} className="text-muted-foreground" />
                  <span>{user.city || 'India'}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Calendar size={14} className="text-muted-foreground" />
                  <span>Joined {new Date(user.createdAt || Date.now()).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>
                </div>
                {user.github && (
                  <div className="flex items-center gap-2.5">
                    <Github size={14} className="text-muted-foreground" />
                    <a href={user.github.startsWith('http') ? user.github : `https://${user.github}`} target="_blank" rel="noreferrer" className="hover:underline text-info-strong">
                      {user.github.replace('https://', '')}
                    </a>
                  </div>
                )}
                {user.linkedin && (
                  <div className="flex items-center gap-2.5">
                    <Linkedin size={14} className="text-muted-foreground" />
                    <a href={user.linkedin.startsWith('http') ? user.linkedin : `https://${user.linkedin}`} target="_blank" rel="noreferrer" className="hover:underline text-info-strong">
                      {user.linkedin.replace('https://', '')}
                    </a>
                  </div>
                )}
                {user.portfolio && (
                  <div className="flex items-center gap-2.5">
                    <Globe size={14} className="text-muted-foreground" />
                    <a href={user.portfolio.startsWith('http') ? user.portfolio : `https://${user.portfolio}`} target="_blank" rel="noreferrer" className="hover:underline text-info-strong">
                      {user.portfolio.replace('https://', '')}
                    </a>
                  </div>
                )}
              </div>
            </Card>

            {/* Skills */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-3">Skills</h3>
              {!parsedSkills.length ? <EmptyState compact title="No skills listed" description="Edit your profile to add skills." /> : <div className="flex flex-wrap gap-1.5">
                {parsedSkills.map(s => (
                  <Pill key={s} variant="info">
                    {s}
                  </Pill>
                ))}
              </div>}
            </Card>
          </div>

          {/* Right panel: Stats and progress */}
          <div className="col-span-12 lg:col-span-8 space-y-5">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                { label: 'Mock Interviews', value: analytics?.stats?.totalSessions ?? user.stats?.totalSessions ?? '—', color: 'var(--meter-blue)' },
                { label: 'Best Score', value: analytics?.stats?.totalSessions && analytics.stats.bestScore != null ? analytics.stats.bestScore + '%' : '—', color: 'var(--meter-purple)' },
                { label: 'Total Questions', value: analytics?.stats?.totalQuestions ?? '—', color: 'var(--meter-green)' },
                { label: 'Average Score', value: analytics?.stats?.totalSessions && analytics.stats.avgScore != null ? analytics.stats.avgScore + '%' : '—', color: 'var(--meter-amber)' }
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

            {/* Preparation Progress */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-4">
                Preparation Progress
              </h3>
              <SkillBreakdown dimensions={analytics?.stats?.totalSessions ? analytics.dimensions : null} />
            </Card>

            {/* Achievements */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-4">
                Achievements
              </h3>
              {analytics?.stats?.totalSessions ? (
                <p className="text-sm text-muted-foreground">First mock interview completed</p>
              ) : (
                <EmptyState compact icon={Award} title="No achievements yet" description="Complete your first mock interview to get started." />
              )}
            </Card>

            {/* Preferences */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-4">
                Preferences
              </h3>
              <div className="space-y-3">
                {[
                  { label: 'Target Role', value: user.role || 'Not set' },
                  { label: 'Target Companies', value: user.targetCompanies || 'Not set' },
                  { label: 'Experience Level', value: user.experience || 'Not set' },
                  { label: 'Graduation Year', value: user.graduationYear || 'Not set' }
                ].map((p) => (
                  <div key={p.label} className="flex items-center justify-between py-2.5 border-b last:border-0 border-slate-100 dark:border-slate-800 font-semibold text-xs text-slate-600 dark:text-muted-foreground">
                    <span className="text-muted-foreground uppercase tracking-wider">{p.label}</span>
                    <span className="text-[#0f172a] dark:text-white">
                      {p.value}
                    </span>
                  </div>
                ))}
              </div>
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
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Personal Information</h3>
                  </div>
                  <ProfilePhotoPicker
                    value={form.profilePhoto}
                    onChange={(value, nextUser) => {
                      set('profilePhoto', value);
                      if (nextUser) setUser(nextUser);
                    }}
                    name={form.name || user.name}
                    description="Upload a photo from your device to use across your student dashboard."
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="full-name" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Full Name</Label>
                      <Input id="full-name" value={form.name || ''} onChange={e => set('name', e.target.value)} className="rounded-xl font-semibold" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email-address" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Email Address</Label>
                      <Input id="email-address" value={user.email} disabled className="opacity-50 cursor-not-allowed rounded-xl font-semibold" />
                      <p className="text-[11px] text-muted-foreground font-semibold">Email cannot be changed</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="mobile-number" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Mobile Number</Label>
                      <Input id="mobile-number" value={form.phone || ''} onChange={e => set('phone', e.target.value)} placeholder="10-digit mobile" className="rounded-xl font-semibold" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="city-location" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">City / Location</Label>
                      <Input id="city-location" value={form.city || ''} onChange={e => set('city', e.target.value)} placeholder="e.g. Mumbai, Delhi" className="rounded-xl font-semibold" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="bio" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Bio</Label>
                    <Textarea id="bio" value={form.bio || ''} onChange={e => set('bio', e.target.value)} placeholder="Write a short bio about yourself, your goals, and what you're working on..." className="min-h-[90px] rounded-xl font-semibold text-sm" />
                  </div>
                </>
              )}

              {activeTab === 'professional' && (
                <>
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Professional Details</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="target-role" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Target Role</Label>
                      <select id="target-role"
                        className="w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-[#0f172a] bg-white dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                        style={{ borderColor: 'rgba(0,0,0,0.07)' }}
                        value={form.role || ROLES[0]}
                        onChange={e => set('role', e.target.value)}
                      >
                        {ROLES.map(r => <option key={r}>{r}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="experience-level" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Experience Level</Label>
                      <select id="experience-level"
                        className="w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-[#0f172a] bg-white dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                        style={{ borderColor: 'rgba(0,0,0,0.07)' }}
                        value={form.experience || 'Fresher'}
                        onChange={e => set('experience', e.target.value)}
                      >
                        {EXP.map(x => <option key={x}>{x}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="key-skills" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Key Skills</Label>
                    <Input id="key-skills" value={form.skills || ''} onChange={e => set('skills', e.target.value)} placeholder="React, Node.js, Python, SQL, Docker..." className="rounded-xl font-semibold" />
                    <p className="text-[11px] text-muted-foreground font-semibold">Comma-separated. Used to tailor your interview questions.</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="target-companies" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Target Companies</Label>
                    <Input id="target-companies" value={form.targetCompanies || ''} onChange={e => set('targetCompanies', e.target.value)} placeholder="Google, Amazon, Flipkart, Zepto..." className="rounded-xl font-semibold" />
                  </div>
                  <div className="pb-3 pt-2 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">Education</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="college-university" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">College / University</Label>
                      <Input id="college-university" value={form.college || ''} onChange={e => set('college', e.target.value)} placeholder="IIT Bombay" className="rounded-xl font-semibold" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="degree" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Degree</Label>
                      <Input id="degree" value={form.degree || ''} onChange={e => set('degree', e.target.value)} placeholder="B.Tech Computer Science" className="rounded-xl font-semibold" />
                    </div>
                  </div>
                  <div className="w-full md:w-48">
                    <div className="space-y-2">
                      <Label htmlFor="graduation-year" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Graduation Year</Label>
                      <select id="graduation-year"
                        className="w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-[#0f172a] bg-white dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                        style={{ borderColor: 'rgba(0,0,0,0.07)' }}
                        value={form.graduationYear || '2026'}
                        onChange={e => set('graduationYear', e.target.value)}
                      >
                        {YEARS.map(y => <option key={y}>{y}</option>)}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'links' && (
                <>
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Social &amp; Portfolio Links</h3>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="github-profile" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">GitHub Profile</Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"><Github size={14} /></span>
                        <Input id="github-profile" value={form.github || ''} onChange={e => set('github', e.target.value)} placeholder="https://github.com/username" className="pl-10 rounded-xl font-semibold" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="linkedin-profile" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">LinkedIn Profile</Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"><Linkedin size={14} /></span>
                        <Input id="linkedin-profile" value={form.linkedin || ''} onChange={e => set('linkedin', e.target.value)} placeholder="https://linkedin.com/in/username" className="pl-10 rounded-xl font-semibold" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="portfolio-website" className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Portfolio / Website</Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"><Globe size={14} /></span>
                        <Input id="portfolio-website" value={form.portfolio || ''} onChange={e => set('portfolio', e.target.value)} placeholder="https://yourportfolio.com" className="pl-10 rounded-xl font-semibold" />
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-positive">{saved && 'Changes saved successfully!'}</span>
                <GradientButton onClick={saveProfile} disabled={saving} className="px-6 h-11 shadow-md shadow-blue-500/10">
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
