'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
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
  User, Mail, MapPin, Calendar, Linkedin, Briefcase, 
  Award, Sparkles, BookOpen, Edit, Plus, Star, Clock, 
  IndianRupee, Phone, CheckCircle2, ChevronRight, AlertTriangle 
} from 'lucide-react';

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
const EXP = ['1-2 years', '2-4 years', '4-6 years', '6+ years'];

const TABS = [
  { id: 'personal', label: 'Personal Info' },
  { id: 'professional', label: 'Professional Details' },
  { id: 'links', label: 'Links & Social' },
];

export default function InterviewerProfilePage() {
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('personal');
  const [editing, setEditing] = useState(false);

  // Stats derived from profile
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [slots, setSlots] = useState([]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    Promise.all([
      fetch('/api/users/profile', { credentials: 'include', cache: 'no-store' }).then(r => r.json()),
      fetch('/api/bookings/mine', { credentials: 'include' }).then(r => r.json()),
      fetch('/api/services', { credentials: 'include' }).then(r => r.json()),
      fetch('/api/slots', { credentials: 'include' }).then(r => r.json()),
    ]).then(([userRes, bookingsRes, servicesRes, slotsRes]) => {
      if (userRes.success) {
        setUser(userRes.user);
        setForm(userRes.user);
      }
      if (bookingsRes.success) setBookings(bookingsRes.bookings || []);
      if (servicesRes.success) {
        const myServices = (servicesRes.services || []).filter(
          s => !s.interviewer || String(s.interviewer?._id || s.interviewer) === String(userRes.user?._id || '')
        );
        setServices(myServices);
      }
      if (slotsRes.success) setSlots(slotsRes.slots || []);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const saveProfile = async () => {
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      // Only send fields the API schema accepts (avoids 'Unrecognized key' errors)
      const { name, phone, city, bio, profilePhoto, linkedin, github, portfolio,
              role, experience, college, degree, graduationYear, skills, targetCompanies,
              expertise, currentCompany, yearsOfExperience, interviewerBio,
              companyName, companyWebsite, companySize, industry, companyDescription } = form;
      const payload = { name, phone, city, bio, profilePhoto, linkedin, github, portfolio,
              role, experience, college, degree, graduationYear, skills, targetCompanies,
              expertise, currentCompany, yearsOfExperience, interviewerBio,
              companyName, companyWebsite, companySize, industry, companyDescription };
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
      setError('Network error. Please try again.');
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[260px] gap-3">
        <div style={{ width: 36, height: 36, border: '3px solid rgba(59, 130, 246, 0.1)', borderTop: '3px solid #3b82f6', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <p className="text-slate-400 text-sm">Loading profile...</p>
      </div>
    );
  }

  // Calculate statistics
  const earnings = bookings.filter(b => ['confirmed', 'completed'].includes(b.status)).reduce((sum, b) => sum + (b.amount || 0), 0);
  const openSlots = slots.filter(s => !s.isBooked).length;
  const completedSessions = bookings.filter(b => b.status === 'completed').length;

  const steps = [
    { done: !!user?.interviewerBio, label: 'Add your bio and expertise', href: '/interviewer/profile' },
    { done: services.length > 0, label: 'Set up services and pricing', href: '/interviewer/services' },
    { done: slots.length > 0, label: 'Publish availability slots', href: '/interviewer/slots' },
    { done: !!user?.isApprovedInterviewer, label: 'Get admin approval', href: null },
  ];
  const completedSteps = steps.filter(s => s.done).length;
  const progress = Math.round((completedSteps / steps.length) * 100);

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
            Interviewer <span className="gradient-text">{editing ? 'Settings' : 'Overview'}</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            {editing ? 'Modify your account details and expertise' : 'View your credibility score, bio and active slots'}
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
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-500 text-sm rounded-xl px-4 py-3 font-semibold">
          <AlertTriangle size={15} /> Warning: {error}
        </div>
      )}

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
                {user.expertise || 'Technical Mentor'} {user.currentCompany ? `at ${user.currentCompany}` : ''}
              </p>
              
              <Pill variant={user.isApprovedInterviewer ? 'success' : 'warning'} className="mt-2.5">
                {user.isApprovedInterviewer ? 'VERIFIED COACH' : 'PENDING APPROVAL'}
              </Pill>

              <div className="w-full mt-5 space-y-3 text-left border-t border-slate-100 dark:border-slate-800 pt-4 text-xs font-semibold text-[#475569] dark:text-slate-400">
                <div className="flex items-center gap-2.5">
                  <Mail size={14} className="text-[#94a3b8]" />
                  <span className="truncate">{user.email}</span>
                </div>
                {user.phone && (
                  <div className="flex items-center gap-2.5">
                    <Phone size={14} className="text-[#94a3b8]" />
                    <span>{user.phone}</span>
                  </div>
                )}
                <div className="flex items-center gap-2.5">
                  <MapPin size={14} className="text-[#94a3b8]" />
                  <span>{user.city || 'Location unspecified'}</span>
                </div>
                {user.yearsOfExperience && (
                  <div className="flex items-center gap-2.5">
                    <Award size={14} className="text-[#94a3b8]" />
                    <span>{user.yearsOfExperience} experience</span>
                  </div>
                )}
                <div className="flex items-center gap-2.5">
                  <Calendar size={14} className="text-[#94a3b8]" />
                  <span>Joined {new Date(user.createdAt || Date.now()).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>
                </div>
                {user.linkedin && (
                  <div className="flex items-center gap-2.5">
                    <Linkedin size={14} className="text-[#94a3b8]" />
                    <a href={user.linkedin.startsWith('http') ? user.linkedin : `https://${user.linkedin}`} target="_blank" rel="noreferrer" className="hover:underline text-blue-500 truncate">
                      {user.linkedin.replace('https://', '').replace('www.', '')}
                    </a>
                  </div>
                )}
              </div>
            </Card>

            {/* Specialized Areas */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-3">Expertise Topics</h3>
              <div className="flex flex-wrap gap-1.5">
                {user.expertise ? (
                  <Pill variant="info">{user.expertise}</Pill>
                ) : (
                  <span className="text-xs text-slate-400">Specify your expertise in Profile Settings</span>
                )}
                <Pill variant="info">Interview Simulation</Pill>
                <Pill variant="info">Resume Feedback</Pill>
                <Pill variant="info">System Design</Pill>
              </div>
            </Card>
          </div>

          {/* Right panel: Stats and progress */}
          <div className="col-span-12 lg:col-span-8 space-y-5">
            {/* Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Total Bookings', value: bookings.length, color: '#3b82f6' },
                { label: 'Rating Score', value: user?.rating ? `${user.rating.toFixed(1)} ★` : '4.9 ★', color: '#a855f7' },
                { label: 'Open Slots', value: openSlots, color: '#10b981' },
                { label: 'Active Services', value: services.length, color: '#f59e0b' }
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

            {/* Onboarding Checklist */}
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#0f172a] dark:text-white flex items-center gap-1.5">
                  <Sparkles size={16} className="text-[#a855f7]" /> Onboarding Checklist
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-400">{completedSteps}/{steps.length} Steps</span>
                  <div className="w-16 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {steps.map((item, index) => (
                  <div key={item.label} className={`flex items-center gap-3 p-3 rounded-xl border-[1.5px] ${item.done ? 'bg-blue-50/40 dark:bg-blue-500/5 border-blue-200/50 dark:border-blue-500/10' : 'bg-slate-50 dark:bg-white/5 border-slate-100 dark:border-white/5'}`}>
                    <div className={`w-[24px] h-[24px] rounded-lg flex items-center justify-center shrink-0 ${item.done ? 'bg-blue-500 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-400'}`}>
                      {item.done ? (
                        <svg width="10" height="10" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>
                      ) : (
                        <span className="text-[10px] font-bold">{index + 1}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className={`text-[12.5px] truncate font-semibold ${item.done ? 'text-slate-400 dark:text-slate-500 line-through' : 'text-slate-700 dark:text-slate-200'}`}>
                        {item.label}
                      </div>
                    </div>
                    {!item.done && item.href && (
                      <Link href={item.href} className="text-xs text-blue-500 font-semibold no-underline shrink-0">Go →</Link>
                    )}
                  </div>
                ))}
              </div>
            </Card>

            {/* About / Bio block */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-3">About Me</h3>
              {user.interviewerBio ? (
                <div className="text-[13.5px] leading-relaxed text-slate-600 dark:text-slate-300 bg-[#f8fafc] dark:bg-slate-900/60 p-4 rounded-xl border border-slate-100 dark:border-slate-800 font-medium italic relative">
                  &ldquo;{user.interviewerBio}&rdquo;
                </div>
              ) : (
                <div className="text-sm text-slate-400 py-4 flex flex-col items-center justify-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl gap-2">
                  <span>Describe your design patterns, architectural experience, and interview formats.</span>
                  <button onClick={() => { setActiveTab('personal'); setEditing(true); }} className="text-xs font-semibold text-blue-500 hover:underline">Add bio now</button>
                </div>
              )}
            </Card>

            {/* Financial Credentials */}
            <Card>
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white mb-4">
                Service Earnings & bookings
              </h3>
              <div className="space-y-3">
                {[
                  { label: 'Lifetime Bookings Value', value: `₹${earnings.toLocaleString()}`, color: '#22c55e' },
                  { label: 'Completed Interviews', value: `${completedSessions} sessions`, color: '#3b82f6' },
                  { label: 'Pending Payout', value: '₹0', color: '#94a3b8' }
                ].map((p) => (
                  <div key={p.label} className="flex items-center justify-between py-2.5 border-b last:border-0 border-slate-100 dark:border-slate-800 font-semibold text-xs text-slate-600 dark:text-slate-400">
                    <span className="text-[#94a3b8] uppercase tracking-wider">{p.label}</span>
                    <span style={{ color: p.color }} className="font-bold">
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
                    description="Upload a professional photo. This will be shown across booking panels and search results."
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                        <User size={13} /> Full Name
                      </Label>
                      <Input 
                        value={form.name || ''} 
                        onChange={e => set('name', e.target.value)} 
                        placeholder="Your full name"
                        className="rounded-xl font-semibold" 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                        <Mail size={13} /> Email Address
                      </Label>
                      <Input 
                        value={user.email} 
                        disabled 
                        className="opacity-50 cursor-not-allowed rounded-xl font-semibold bg-slate-50 dark:bg-white/5" 
                      />
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 font-semibold pl-1">Email cannot be changed</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                        <Phone size={13} /> Contact Number
                      </Label>
                      <Input 
                        value={form.phone || ''} 
                        onChange={e => set('phone', e.target.value)} 
                        placeholder="10-digit mobile" 
                        className="rounded-xl font-semibold" 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                        <MapPin size={13} /> City / Location
                      </Label>
                      <Input 
                        value={form.city || ''} 
                        onChange={e => set('city', e.target.value)} 
                        placeholder="e.g. Bangalore, Mumbai" 
                        className="rounded-xl font-semibold" 
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                      <BookOpen size={13} /> Bio / About You
                    </Label>
                    <Textarea 
                      value={form.interviewerBio || ''} 
                      onChange={e => set('interviewerBio', e.target.value)} 
                      placeholder="Describe your design patterns, architectural experience, interview formats you specialize in..." 
                      className="min-h-[100px] rounded-xl font-semibold text-sm" 
                    />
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
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                        <Sparkles size={13} /> Area of Expertise
                      </Label>
                      <select
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-sm font-semibold text-[#0f172a] dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        value={form.expertise || ROLES[0]}
                        onChange={e => set('expertise', e.target.value)}
                      >
                        {ROLES.map(r => <option key={r}>{r}</option>)}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                        <Briefcase size={13} /> Current Company
                      </Label>
                      <Input 
                        value={form.currentCompany || ''} 
                        onChange={e => set('currentCompany', e.target.value)} 
                        placeholder="Google, Microsoft, Razorpay..." 
                        className="rounded-xl font-semibold" 
                      />
                    </div>
                  </div>

                  <div className="w-full md:w-1/2 md:pr-2">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                        <Award size={13} /> Years of Experience
                      </Label>
                      <select
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-sm font-semibold text-[#0f172a] dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        value={form.yearsOfExperience || EXP[0]}
                        onChange={e => set('yearsOfExperience', e.target.value)}
                      >
                        {EXP.map(x => <option key={x}>{x}</option>)}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'links' && (
                <>
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Social & Professional Links</h3>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider flex items-center gap-1.5">
                      <Linkedin size={13} /> LinkedIn Profile URL
                    </Label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"><Linkedin size={14} /></span>
                      <Input 
                        value={form.linkedin || ''} 
                        onChange={e => set('linkedin', e.target.value)} 
                        placeholder="https://linkedin.com/in/username" 
                        className="pl-10 rounded-xl font-semibold" 
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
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
