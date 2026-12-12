'use client';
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
import { Camera, Mail, MapPin, Calendar, Github, Linkedin, Globe, Edit, Save, Award, AwardIcon } from 'lucide-react';
import { ProgressBar } from '@/components/ui/ProgressBar';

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

const achievements = [
  { label: '30-Day Streak', icon: '🔥', date: 'May 2026' },
  { label: '100 Problems Solved', icon: '💯', date: 'Apr 2026' },
  { label: 'First Mock Interview', icon: '🎤', date: 'Mar 2026' },
  { label: 'Resume Score 80+', icon: '📄', date: 'May 2026' },
  { label: 'Community Contributor', icon: '⭐', date: 'Apr 2026' }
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

  useEffect(() => {
    Promise.all([
      fetch('/api/users/profile', { credentials: 'include', cache: 'no-store' }).then(r => r.json()),
      fetch('/api/analytics/overview', { credentials: 'include' }).then(r => r.json())
    ]).then(([profileData, analyticsData]) => {
      if (profileData.success) {
        setUser(profileData.user);
        setForm(profileData.user);
      }
      if (analyticsData.success) {
        setAnalytics(analyticsData);
      }
    }).catch(err => console.error("Failed to load profile details:", err));
  }, []);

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

  if (!user) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[260px] gap-3">
        <div style={{ width: 36, height: 36, border: '3px solid rgba(59, 130, 246, 0.1)', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p className="text-slate-400 text-sm">Loading profile...</p>
      </div>
    );
  }

  const userInitials = user.name?.split(' ').map(n => n.charAt(0)).join('').toUpperCase().slice(0, 2) || 'RM';
  const parsedSkills = typeof form.skills === 'string' 
    ? form.skills.split(',').map(s => s.trim()).filter(Boolean) 
    : Array.isArray(form.skills) ? form.skills : ['System Design', 'React', 'Node.js', 'Python'];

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
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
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
              <p className="text-[13px] text-[#475569] dark:text-slate-400 mt-1 font-semibold">
                {user.role || 'Software Student'} · {user.college || 'PrepEdge'}
              </p>
              <Pill variant={(user.planSummary?.plan || 'free') === 'free' ? 'info' : 'success'} className="mt-2.5">
                {(user.planSummary?.plan || 'free').toUpperCase()} Tier
              </Pill>

              <div className="w-full mt-5 space-y-3 text-left border-t border-slate-100 dark:border-slate-800 pt-4 text-xs font-semibold text-[#475569] dark:text-slate-400">
                <div className="flex items-center gap-2.5">
                  <Mail size={14} className="text-[#94a3b8]" />
                  <span className="truncate">{user.email}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin size={14} className="text-[#94a3b8]" />
                  <span>{user.city || 'India'}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Calendar size={14} className="text-[#94a3b8]" />
                  <span>Joined {new Date(user.createdAt || Date.now()).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>
                </div>
                {user.github && (
                  <div className="flex items-center gap-2.5">
                    <Github size={14} className="text-[#94a3b8]" />
                    <a href={user.github.startsWith('http') ? user.github : `https://${user.github}`} target="_blank" rel="noreferrer" className="hover:underline text-blue-500">
                      {user.github.replace('https://', '')}
                    </a>
                  </div>
                )}
                {user.linkedin && (
                  <div className="flex items-center gap-2.5">
                    <Linkedin size={14} className="text-[#94a3b8]" />
                    <a href={user.linkedin.startsWith('http') ? user.linkedin : `https://${user.linkedin}`} target="_blank" rel="noreferrer" className="hover:underline text-blue-500">
                      {user.linkedin.replace('https://', '')}
                    </a>
                  </div>
                )}
                {user.portfolio && (
                  <div className="flex items-center gap-2.5">
                    <Globe size={14} className="text-[#94a3b8]" />
                    <a href={user.portfolio.startsWith('http') ? user.portfolio : `https://${user.portfolio}`} target="_blank" rel="noreferrer" className="hover:underline text-blue-500">
                      {user.portfolio.replace('https://', '')}
                    </a>
                  </div>
                )}
              </div>
            </Card>

            {/* Skills */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-3">Skills</h3>
              <div className="flex flex-wrap gap-1.5">
                {parsedSkills.map(s => (
                  <Pill key={s} variant="info">
                    {s}
                  </Pill>
                ))}
              </div>
            </Card>
          </div>

          {/* Right panel: Stats and progress */}
          <div className="col-span-12 lg:col-span-8 space-y-5">
            {/* Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Mock Interviews', value: user.stats?.totalSessions || 0, color: '#3b82f6' },
                { label: 'Best Score', value: `${user.stats?.bestScore || 0}%`, color: '#a855f7' },
                { label: 'Coaching Hours', value: '8.5', color: '#10b981' },
                { label: 'Current Streak', value: '12', color: '#f59e0b' }
              ].map(s => (
                <Card key={s.label} hover>
                  <div className="text-[28px] font-bold" style={{ color: s.color }}>
                    {s.value}
                  </div>
                  <div className="text-[11px] font-semibold uppercase text-[#94a3b8] tracking-wide mt-1">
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
              <div className="space-y-4">
                {[
                  { 
                    label: 'System Design', 
                    value: analytics?.rolePerformance?.find(r => r.role === 'System Design')?.bestScore || 35, 
                    color: '#a855f7' 
                  },
                  { 
                    label: 'Behavioral Prep', 
                    value: analytics?.rolePerformance?.find(r => r.role?.toLowerCase().includes('behavioral'))?.bestScore || analytics?.dimensions?.communicationClarity || 68, 
                    color: '#10b981' 
                  },
                  { 
                    label: 'Resume Quality', 
                    value: user.stats?.bestScore || 80, 
                    color: '#f59e0b' 
                  }
                ].map(p => (
                  <div key={p.label}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[13px] font-medium text-[#475569] dark:text-slate-400">
                        {p.label}
                      </span>
                      <span className="text-[13px] font-bold" style={{ color: p.color }}>
                        {p.value}%
                      </span>
                    </div>
                    <ProgressBar value={p.value} color={p.color} height={6} />
                  </div>
                ))}
              </div>
            </Card>

            {/* Achievements */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-4">
                Achievements
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {achievements.map((a) => (
                  <div key={a.label} className="flex flex-col items-center text-center p-3 rounded-xl bg-[#f8fafc] dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                    <span className="text-2xl mb-1.5">{a.icon}</span>
                    <span className="text-[11px] font-bold text-[#0f172a] dark:text-white leading-tight">
                      {a.label}
                    </span>
                    <span className="text-[10px] text-[#94a3b8] mt-0.5 font-semibold">
                      {a.date}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Preferences */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-4">
                Preferences
              </h3>
              <div className="space-y-3">
                {[
                  { label: 'Target Role', value: user.role || 'Frontend Engineer' },
                  { label: 'Target Companies', value: user.targetCompanies || 'Stripe, Google, Vercel, Razorpay' },
                  { label: 'Experience Level', value: user.experience || 'Fresher' },
                  { label: 'Graduation Year', value: user.graduationYear || '2026' }
                ].map((p) => (
                  <div key={p.label} className="flex items-center justify-between py-2.5 border-b last:border-0 border-slate-100 dark:border-slate-800 font-semibold text-xs text-slate-600 dark:text-slate-400">
                    <span className="text-[#94a3b8] uppercase tracking-wider">{p.label}</span>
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
                    ? "bg-white dark:bg-slate-900 text-[#3b82f6] shadow-sm"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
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
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Full Name</Label>
                      <Input value={form.name || ''} onChange={e => set('name', e.target.value)} className="rounded-xl font-semibold" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Email Address</Label>
                      <Input value={user.email} disabled className="opacity-50 cursor-not-allowed rounded-xl font-semibold" />
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 font-semibold">Email cannot be changed</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Mobile Number</Label>
                      <Input value={form.phone || ''} onChange={e => set('phone', e.target.value)} placeholder="10-digit mobile" className="rounded-xl font-semibold" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">City / Location</Label>
                      <Input value={form.city || ''} onChange={e => set('city', e.target.value)} placeholder="e.g. Mumbai, Delhi" className="rounded-xl font-semibold" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Bio</Label>
                    <Textarea value={form.bio || ''} onChange={e => set('bio', e.target.value)} placeholder="Write a short bio about yourself, your goals, and what you're working on..." className="min-h-[90px] rounded-xl font-semibold text-sm" />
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
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Target Role</Label>
                      <select
                        className="w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-[#0f172a] bg-white dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                        style={{ borderColor: 'rgba(0,0,0,0.07)' }}
                        value={form.role || ROLES[0]}
                        onChange={e => set('role', e.target.value)}
                      >
                        {ROLES.map(r => <option key={r}>{r}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Experience Level</Label>
                      <select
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
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Key Skills</Label>
                    <Input value={form.skills || ''} onChange={e => set('skills', e.target.value)} placeholder="React, Node.js, Python, SQL, Docker..." className="rounded-xl font-semibold" />
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 font-semibold">Comma-separated. Used to tailor your interview questions.</p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Target Companies</Label>
                    <Input value={form.targetCompanies || ''} onChange={e => set('targetCompanies', e.target.value)} placeholder="Google, Amazon, Flipkart, Zepto..." className="rounded-xl font-semibold" />
                  </div>
                  <div className="pb-3 pt-2 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">Education</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">College / University</Label>
                      <Input value={form.college || ''} onChange={e => set('college', e.target.value)} placeholder="IIT Bombay" className="rounded-xl font-semibold" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Degree</Label>
                      <Input value={form.degree || ''} onChange={e => set('degree', e.target.value)} placeholder="B.Tech Computer Science" className="rounded-xl font-semibold" />
                    </div>
                  </div>
                  <div className="w-full md:w-48">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Graduation Year</Label>
                      <select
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
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">GitHub Profile</Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"><Github size={14} /></span>
                        <Input value={form.github || ''} onChange={e => set('github', e.target.value)} placeholder="https://github.com/username" className="pl-10 rounded-xl font-semibold" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">LinkedIn Profile</Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"><Linkedin size={14} /></span>
                        <Input value={form.linkedin || ''} onChange={e => set('linkedin', e.target.value)} placeholder="https://linkedin.com/in/username" className="pl-10 rounded-xl font-semibold" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Portfolio / Website</Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"><Globe size={14} /></span>
                        <Input value={form.portfolio || ''} onChange={e => set('portfolio', e.target.value)} placeholder="https://yourportfolio.com" className="pl-10 rounded-xl font-semibold" />
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{saved && 'Changes saved successfully!'}</span>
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
