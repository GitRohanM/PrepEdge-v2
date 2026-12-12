'use client';
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  LayoutGrid, Users, HelpCircle, Briefcase, Settings, 
  GraduationCap, UserCheck, Building2, Mic, FileText, 
  RefreshCw, ShieldCheck, Search, Filter, Plus, Trash2, 
  Activity, Key, CheckCircle, XCircle, ArrowRight, ShieldAlert,
  ChevronRight, Info, Copy, Check, Eye, EyeOff
} from 'lucide-react';
import { Card } from '@/components/ui/PrepCard';
import { Pill } from '@/components/ui/Pill';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { GradientButton } from '@/components/ui/GradientButton';

const ROLES = [
  'Frontend Developer', 'Backend Engineer', 'Full Stack Developer', 
  'Data Scientist', 'ML Engineer', 'DevOps Engineer', 
  'Android Developer', 'System Design'
];

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutGrid },
  { key: 'users', label: 'Users', icon: Users },
  { key: 'questions', label: 'Questions', icon: HelpCircle },
  { key: 'jobs', label: 'Jobs', icon: Briefcase },
  { key: 'settings', label: 'Settings', icon: Settings },
];

function AdminPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tab = searchParams.get('tab') || 'overview';
  const setTab = (key) => router.push(`?tab=${key}`);

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [questions, setQs] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [userFilter, setUF] = useState('all');
  const [copiedKey, setCopiedKey] = useState(null);
  const [visibleKeys, setVisibleKeys] = useState({});
  const toggleKeyVisibility = (key) => setVisibleKeys(prev => ({ ...prev, [key]: !prev[key] }));

  const [qForm, setQForm] = useState({ 
    text: '', role: 'Frontend Developer', category: 'Technical', 
    difficulty: 'Medium', keyConcepts: '' 
  });
  const [saving, setSaving] = useState(false);
  const setQ = (k, v) => setQForm(f => ({ ...f, [k]: v }));

  const [settings] = useState({ 
    adminSecret: '<ADMIN_SECRET>', 
    platformName: 'PrepEdge', 
    maxQuestionsPerSession: 10 
  });

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sRes, uRes, qRes, jRes] = await Promise.all([
        fetch('/api/admin/stats', { credentials: 'include' }).then(r => r.json()),
        fetch('/api/admin/users', { credentials: 'include' }).then(r => r.json()),
        fetch('/api/admin/questions', { credentials: 'include' }).then(r => r.json()),
        fetch('/api/jobs').then(r => r.json()),
      ]);
      if (sRes.success) setStats(sRes.stats);
      if (uRes.success) setUsers(uRes.users);
      if (qRes.success) setQs(qRes.questions);
      if (jRes.success) setJobs(jRes.jobs);
    } catch (e) {
      console.error(e);
    } finally { setLoading(false); }
  };

  const toggleUser = async (id, isActive) => {
    await fetch('/api/admin/users', { 
      method: 'PUT', credentials: 'include', 
      headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify({ userId: id, isActive: !isActive }) 
    });
    setUsers(u => u.map(x => x._id === id ? { ...x, isActive: !isActive } : x));
  };

  const toggleAdmin = async (id, isAdmin) => {
    await fetch('/api/admin/users', { 
      method: 'PUT', credentials: 'include', 
      headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify({ userId: id, isAdmin: !isAdmin }) 
    });
    setUsers(u => u.map(x => x._id === id ? { ...x, isAdmin: !isAdmin } : x));
  };

  const toggleApproveInterviewer = async (id, isApproved) => {
    await fetch('/api/admin/users', { 
      method: 'PUT', credentials: 'include', 
      headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify({ userId: id, isApprovedInterviewer: !isApproved }) 
    });
    setUsers(u => u.map(x => x._id === id ? { ...x, isApprovedInterviewer: !isApproved } : x));
  };

  const addQuestion = async () => {
    if (!qForm.text.trim()) return;
    setSaving(true);
    const res = await fetch('/api/admin/questions', { 
      method: 'POST', credentials: 'include', 
      headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify({ 
        ...qForm, 
        keyConcepts: qForm.keyConcepts.split(',').map(s => s.trim()).filter(Boolean) 
      }) 
    });
    const data = await res.json();
    if (data.success) { 
      setQs(q => [data.question, ...q]); 
      setQForm({ text: '', role: 'Frontend Developer', category: 'Technical', difficulty: 'Medium', keyConcepts: '' }); 
    }
    setSaving(false);
  };

  const deleteQuestion = async (id) => {
    await fetch('/api/admin/questions', { 
      method: 'DELETE', credentials: 'include', 
      headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify({ id }) 
    });
    setQs(q => q.filter(x => x._id !== id));
  };

  const deleteJob = async (id) => {
    await fetch('/api/company/jobs', { 
      method: 'DELETE', credentials: 'include', 
      headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify({ id }) 
    });
    setJobs(j => j.filter(x => x._id !== id));
  };

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const filteredUsers = users.filter(u => {
    const matchSearch = !search || 
      u.name?.toLowerCase().includes(search.toLowerCase()) || 
      u.email?.toLowerCase().includes(search.toLowerCase());
    const matchFilter = userFilter === 'all' || u.accountType === userFilter;
    return matchSearch && matchFilter;
  });

  const byType = (type) => users.filter(u => u.accountType === type).length;

  if (loading) return (
    <div className="flex items-center justify-center flex-col gap-4 min-h-[500px] text-slate-400 dark:text-slate-500">
      <div className="relative w-12 h-12">
        <div className="absolute inset-0 border-4 border-slate-200 dark:border-slate-800 rounded-full" />
        <div className="absolute inset-0 border-4 border-t-indigo-600 rounded-full animate-spin" />
      </div>
      <p className="text-sm font-bold tracking-wide animate-pulse">Loading SaaS Admin Telemetry...</p>
    </div>
  );

  const primaryStats = [
    { label: 'Students', value: byType('student'), icon: GraduationCap, color: '#3b82f6', desc: 'Active learners' },
    { label: 'Interviewers', value: byType('interviewer'), icon: UserCheck, color: '#10b981', desc: 'Expert assessors' },
    { label: 'Companies', value: byType('company'), icon: Building2, color: '#f59e0b', desc: 'Hiring partners' },
    { label: 'Total Users', value: stats?.totalUsers || 0, icon: Users, color: '#a855f7', desc: 'Platform community' },
  ];

  const secondaryStats = [
    { label: 'Sessions Run', value: stats?.totalSessions || 0, icon: Mic, color: '#3b82f6', bg: 'bg-blue-500/10 border-blue-500/20' },
    { label: 'Question Bank', value: stats?.totalQuestions || 0, icon: HelpCircle, color: '#10b981', bg: 'bg-emerald-500/10 border-emerald-500/20' },
    { label: 'Parsed Resumes', value: stats?.totalResumes || 0, icon: FileText, color: '#f43f5e', bg: 'bg-rose-500/10 border-rose-500/20' },
    { label: 'Active Jobs', value: jobs.length, icon: Briefcase, color: '#d97706', bg: 'bg-amber-500/10 border-amber-500/20' },
  ];

  const DIFF_STYLE = {
    Hard: 'bg-red-500/10 border border-red-500/30 text-red-500',
    Medium: 'bg-amber-500/10 border border-amber-500/30 text-amber-500',
    Easy: 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-500',
  };

  const TYPE_GRADIENT = {
    interviewer: 'from-emerald-500 to-teal-400',
    company: 'from-amber-500 to-orange-400',
    student: 'from-blue-500 to-indigo-500',
  };

  const TYPE_PILL = {
    interviewer: 'success',
    company: 'warning',
    student: 'info',
  };

  return (
    <div className="relative min-h-[85vh] space-y-6">
      {/* ── Visual Ambient haze background blobs ── */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
        <div className="absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full bg-indigo-500/10 dark:bg-indigo-900/10 blur-[120px]" />
        <div className="absolute top-20 right-0 w-[400px] h-[400px] rounded-full bg-purple-500/8 dark:bg-purple-900/8 blur-[120px]" />
        <div className="absolute bottom-10 left-1/4 w-[360px] h-[360px] rounded-full bg-pink-500/5 dark:bg-pink-900/5 blur-[120px]" />
      </div>

      {/* Header Banner */}
      <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 rounded-3xl p-6 sm:p-8 text-white border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-indigo-500/10 rounded-full blur-[100px] -mr-20 -mt-20 pointer-events-none" />
        
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/10 dark:bg-white/5 border border-white/15 flex items-center justify-center shadow-inner">
              <ShieldCheck size={22} className="text-indigo-400" strokeWidth={1.8} />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight m-0" style={{ fontFamily: "'Clash Display', sans-serif" }}>
                Admin <span className="text-indigo-400">Panel</span>
              </h1>
              <p className="text-slate-400 text-xs sm:text-sm font-medium mt-1">
                Full telemetry control · Users, mock questions, corporate jobs, and parameters.
              </p>
            </div>
          </div>
          <button 
            onClick={loadAll} 
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white text-xs font-bold hover:bg-white/15 transition-all shadow-md select-none hover:scale-[1.02] active:scale-[0.98]"
          >
            <RefreshCw size={13} className="animate-spin-slow" /> Refresh Telemetry
          </button>
        </div>

        {/* Primary Stat Bento Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8 relative z-10">
          {primaryStats.map(({ label, value, icon: Icon, color, desc }) => (
            <motion.div 
              key={label}
              whileHover={{ y: -2 }}
              className="bg-white/5 hover:bg-white/10 dark:bg-slate-900/40 dark:hover:bg-slate-900/60 rounded-2xl p-4 border border-white/10 dark:border-slate-800 transition-all flex flex-col justify-between min-h-[110px]"
            >
              <div className="flex justify-between items-start">
                <span className="text-[11px] text-slate-400 font-extrabold uppercase tracking-wider">{label}</span>
                <div 
                  className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${color}15`, color }}
                >
                  <Icon size={14} strokeWidth={2.2} />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl sm:text-3xl font-black tracking-tight leading-none text-white">{value}</div>
                <div className="text-[10px] text-slate-400 mt-1 font-semibold">{desc}</div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Secondary Metrics Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {secondaryStats.map(({ label, value, icon: Icon, color, bg }) => (
          <Card key={label} className="!p-4 relative hover:scale-[1.01] transition-all">
            <div className="flex items-center gap-3.5">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${bg}`}>
                <Icon size={18} style={{ color }} strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <div className="text-2xl font-black tracking-tight leading-none" style={{ color }}>{value}</div>
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mt-1.5">{label}</div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Modern Dashboard Segmented Tabs */}
      <div className="flex gap-1 bg-white/80 dark:bg-slate-900/60 backdrop-blur-xl p-1.5 rounded-2xl border border-slate-200/60 dark:border-slate-800/40 w-full overflow-x-auto select-none">
        {TABS.map(({ key, label, icon: Icon }) => {
          const isActive = tab === key;
          return (
            <button 
              key={key} 
              onClick={() => setTab(key)} 
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 border-none outline-none ${
                isActive
                  ? 'bg-indigo-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 bg-transparent'
              }`}
            >
              <Icon size={14} strokeWidth={2.2} />
              {label}
            </button>
          );
        })}
      </div>

      {/* Panel Screens */}
      <div className="min-h-[450px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
          >
            {/* ── TAB: OVERVIEW ── */}
            {tab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* User Breakdown Progress Stack */}
                <div className="lg:col-span-6 space-y-6">
                  <Card className="h-full">
                    <div className="flex items-center gap-2.5 mb-6">
                      <Activity size={16} className="text-indigo-500" />
                      <h3 className="font-extrabold text-sm text-slate-805 dark:text-slate-100 uppercase tracking-wider">User Distribution Breakdown</h3>
                    </div>
                    
                    <div className="space-y-5">
                      {[
                        ['Students', 'student', '#3b82f6', GraduationCap],
                        ['Interviewers', 'interviewer', '#10b981', UserCheck],
                        ['Companies', 'company', '#f59e0b', Building2]
                      ].map(([label, type, color, Icon]) => {
                        const count = byType(type);
                        const pct = users.length ? Math.round((count / users.length) * 100) : 0;
                        return (
                          <div key={type} className="p-3.5 bg-slate-50/50 dark:bg-slate-950/20 border border-slate-100 dark:border-slate-800/60 rounded-2xl">
                            <div className="flex justify-between items-center mb-2.5 text-xs">
                              <span className="font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                <span className="w-5 h-5 rounded-md flex items-center justify-center text-white" style={{ backgroundColor: color }}>
                                  <Icon size={12} strokeWidth={2.2} />
                                </span>
                                {label}
                              </span>
                              <span className="font-black text-sm" style={{ color }}>
                                {count} <span className="text-[10px] text-slate-400 font-bold ml-1">({pct}%)</span>
                              </span>
                            </div>
                            <ProgressBar value={pct} color={color} height={8} />
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                </div>

                {/* Platform Summary Telemetry */}
                <div className="lg:col-span-6">
                  <Card>
                    <div className="flex items-center gap-2.5 mb-5">
                      <Settings size={16} className="text-indigo-500" />
                      <h3 className="font-extrabold text-sm text-slate-805 dark:text-slate-100 uppercase tracking-wider">System Operations Log</h3>
                    </div>
                    
                    <div className="space-y-1">
                      {[
                        ['Total Platform Users', stats?.totalUsers || 0, '👥'],
                        ['Mock Sessions Conducted', stats?.totalSessions || 0, '🎙️'],
                        ['Total Parsed Resumes', stats?.totalResumes || 0, '📄'],
                        ['Technical Question Bank', stats?.totalQuestions || 0, '❓'],
                        ['Active Vacancies Listings', jobs.length, '💼'],
                        ['Historical Readiness Avg', `${stats?.avgScore || 0}%`, '🏆'],
                      ].map(([l, v, emoji]) => (
                        <div key={l} className="flex justify-between items-center py-3.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-450 flex items-center gap-2">
                            <span className="text-sm">{emoji}</span> {l}
                          </span>
                          <span className="text-sm font-black text-slate-800 dark:text-slate-100">{v}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              </div>
            )}

            {/* ── TAB: USERS ── */}
            {tab === 'users' && (
              <div className="space-y-5">
                {/* Filter / Search Actions */}
                <div className="bg-white/80 dark:bg-slate-900/60 backdrop-blur-xl rounded-2xl border border-slate-200/60 dark:border-slate-800/40 p-4 flex flex-col md:flex-row md:items-center gap-3">
                  <div className="relative flex-1">
                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input 
                      value={search} 
                      onChange={e => setSearch(e.target.value)} 
                      placeholder="Search accounts by name or email ID..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 border-slate-100 dark:border-slate-800/80 text-slate-800 dark:text-slate-100 font-semibold"
                    />
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Filter size={14} className="text-slate-400" />
                      <select 
                        value={userFilter} 
                        onChange={e => setUF(e.target.value)} 
                        className="px-3.5 py-2.5 rounded-xl border bg-white dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500 border-slate-100 dark:border-slate-800/80"
                      >
                        <option value="all">All Profiles Types</option>
                        <option value="student">Students Only</option>
                        <option value="interviewer">Assessors Only</option>
                        <option value="company">Corporate Entities</option>
                      </select>
                    </div>
                    
                    <Pill variant="muted" className="text-xs font-black self-center tracking-wide py-1.5 px-3">
                      {filteredUsers.length} Match
                    </Pill>
                  </div>
                </div>

                {/* User Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredUsers.map(u => (
                    <Card key={u._id} hover className="!p-4.5 flex flex-col justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className={`w-11 h-11 rounded-full bg-gradient-to-br ${TYPE_GRADIENT[u.accountType] || TYPE_GRADIENT.student} flex items-center justify-center text-sm font-extrabold text-white shrink-0 shadow-inner`}>
                          {getAuthorInitials(u.name)}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-extrabold text-sm text-slate-805 dark:text-slate-100 truncate">{u.name}</span>
                            {u.isAdmin && (
                              <span className="bg-indigo-500/10 border border-indigo-500/30 text-indigo-500 text-[9px] font-black rounded-md px-1.5 py-0.5 tracking-wide">
                                ADMIN
                              </span>
                            )}
                            <Pill variant={TYPE_PILL[u.accountType] || 'muted'} size="sm" className="text-[9px] uppercase font-black tracking-wider px-2">
                              {u.accountType}
                            </Pill>
                            {u.accountType === 'interviewer' && (
                              <span className={`text-[9px] font-black rounded-md px-1.5 py-0.5 tracking-wide ${
                                u.isApprovedInterviewer 
                                  ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-500' 
                                  : 'bg-amber-500/10 border border-amber-500/30 text-amber-500'
                              }`}>
                                {u.isApprovedInterviewer ? 'VERIFIED COACH' : 'PENDING APPROVAL'}
                              </span>
                            )}
                            {!u.isActive && (
                              <span className="bg-red-500/10 border border-red-500/30 text-red-500 text-[9px] font-black rounded-md px-1.5 py-0.5 tracking-wide">
                                SUSPENDED
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 dark:text-slate-500 mt-1 font-semibold truncate">{u.email}</div>
                        </div>
                      </div>

                      {/* Admin Controls */}
                      <div className="flex flex-col gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/80 mt-1">
                        <div className="flex gap-2">
                          <button 
                            onClick={() => toggleAdmin(u._id, u.isAdmin)} 
                            className={`flex-1 py-2 rounded-xl text-[11px] font-bold transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer border ${
                              u.isAdmin 
                                ? 'bg-amber-500/10 hover:bg-amber-500/15 border-amber-500/25 text-amber-600 dark:text-amber-400' 
                                : 'bg-slate-100 dark:bg-slate-950 hover:bg-slate-200 dark:hover:bg-slate-900 border-slate-200/50 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {u.isAdmin ? 'Strip Admin' : 'Assign Admin'}
                          </button>
                          <button 
                            onClick={() => toggleUser(u._id, u.isActive)} 
                            className={`flex-1 py-2 rounded-xl text-[11px] font-bold transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer border ${
                              u.isActive 
                                ? 'bg-red-500/10 hover:bg-red-500/15 border-red-500/25 text-red-600 dark:text-red-400' 
                                : 'bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {u.isActive ? 'Suspend User' : 'Restore User'}
                          </button>
                        </div>
                        {u.accountType === 'interviewer' && (
                          <button 
                            onClick={() => toggleApproveInterviewer(u._id, u.isApprovedInterviewer)} 
                            className={`w-full py-2.5 rounded-xl text-[11px] font-bold transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer border ${
                              u.isApprovedInterviewer 
                                ? 'bg-indigo-500/10 hover:bg-indigo-500/15 border-indigo-500/25 text-indigo-650 dark:text-indigo-400' 
                                : 'bg-indigo-600 hover:bg-indigo-700 border-transparent text-white shadow-sm shadow-indigo-600/10'
                            }`}
                          >
                            {u.isApprovedInterviewer ? 'Revoke Coach Approval' : 'Approve & Verify Coach'}
                          </button>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* ── TAB: QUESTIONS ── */}
            {tab === 'questions' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Question Creator workshop */}
                <div className="xl:col-span-5 space-y-6">
                  <Card className="h-fit">
                    <div className="flex items-center gap-2 mb-5">
                      <Plus size={16} className="text-indigo-500" />
                      <h3 className="font-extrabold text-sm text-slate-805 dark:text-slate-100 uppercase tracking-wider">Add Diagnostic Question</h3>
                    </div>
                    
                    <div className="space-y-4">
                      <div>
                        <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider block mb-1.5">Question Content *</label>
                        <textarea 
                          value={qForm.text} 
                          onChange={e => setQ('text', e.target.value)} 
                          placeholder="Type target interview prompt text here..." 
                          rows={4}
                          className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-950 outline-none resize-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                          style={{ minHeight: 90 }}
                        />
                      </div>
                      
                      <div>
                        <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider block mb-1.5">Focus Track Role</label>
                        <div className="relative">
                          <select 
                            value={qForm.role} 
                            onChange={e => setQ('role', e.target.value)} 
                            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500 appearance-none cursor-pointer"
                          >
                            {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider block mb-1.5">Category</label>
                          <select 
                            value={qForm.category} 
                            onChange={e => setQ('category', e.target.value)} 
                            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                          >
                            <option value="Technical">Technical</option>
                            <option value="Behavioural">Behavioural</option>
                            <option value="Mixed">Mixed</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider block mb-1.5">Difficulty</label>
                          <select 
                            value={qForm.difficulty} 
                            onChange={e => setQ('difficulty', e.target.value)} 
                            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                          >
                            <option value="Easy">Easy</option>
                            <option value="Medium">Medium</option>
                            <option value="Hard">Hard</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider block mb-1.5">Required Concepts (comma-separated)</label>
                        <input 
                          value={qForm.keyConcepts} 
                          onChange={e => setQ('keyConcepts', e.target.value)} 
                          placeholder="e.g. Closures, Garbage Collector, Execution Context" 
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs text-slate-805 dark:text-slate-200 bg-white dark:bg-slate-950 outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                        />
                      </div>

                      <GradientButton 
                        onClick={addQuestion} 
                        disabled={saving || !qForm.text.trim()}
                        className="w-full h-11 text-xs font-bold shadow-md shadow-blue-500/10"
                      >
                        {saving ? 'Saving...' : 'Deploy to Vault →'}
                      </GradientButton>
                    </div>
                  </Card>
                </div>

                {/* Scrollable Vault list */}
                <div className="xl:col-span-7">
                  <div className="bg-white/80 dark:bg-slate-900/60 backdrop-blur-xl rounded-3xl border border-slate-200/60 dark:border-slate-800/40 overflow-hidden shadow-lg">
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800/80 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/20">
                      <div className="flex items-center gap-2">
                        <HelpCircle size={16} className="text-indigo-500" />
                        <h3 className="font-extrabold text-sm text-slate-805 dark:text-slate-100 uppercase tracking-wider">Question Bank Vault</h3>
                      </div>
                      <Pill variant="info" className="text-xs font-black tracking-wide py-1 px-3">
                        {questions.length} Active
                      </Pill>
                    </div>
                    
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
                      {questions.length === 0 ? (
                        <div className="text-center py-16 text-slate-400 dark:text-slate-500">
                          <HelpCircle size={32} className="mx-auto text-slate-400 mb-2.5 opacity-60" />
                          <p className="text-xs font-bold">No questions loaded in this track yet.</p>
                        </div>
                      ) : (
                        questions.map(q => (
                          <div key={q._id} className="p-5 hover:bg-slate-50/50 dark:hover:bg-slate-950/10 transition-colors flex gap-4 items-start">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-slate-800 dark:text-slate-200 font-extrabold leading-relaxed mb-3.5">{q.text}</p>
                              
                              <div className="flex gap-2 flex-wrap items-center">
                                <span className="bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-[10px] font-black rounded-md px-2 py-0.5 tracking-wide">
                                  {q.role}
                                </span>
                                <span className={`text-[10px] font-black rounded-md px-2 py-0.5 uppercase ${DIFF_STYLE[q.difficulty] || DIFF_STYLE.Medium}`}>
                                  {q.difficulty}
                                </span>
                                <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-black rounded-md px-2 py-0.5 uppercase tracking-wide">
                                  {q.category}
                                </span>
                              </div>
                            </div>
                            
                            <button 
                              onClick={() => deleteQuestion(q._id)} 
                              className="w-7 h-7 rounded-lg bg-red-500/10 border border-transparent hover:border-red-500/35 hover:bg-red-500/20 flex items-center justify-center text-red-500 transition-all shrink-0 hover:scale-105"
                              title="Delete Question"
                            >
                              <Trash2 size={13} strokeWidth={2.2} />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── TAB: JOBS ── */}
            {tab === 'jobs' && (
              <div className="space-y-5">
                <div className="flex justify-between items-center bg-white/80 dark:bg-slate-900/60 p-4 rounded-2xl border border-slate-200/60 dark:border-slate-800/40">
                  <h3 className="font-extrabold text-sm text-slate-805 dark:text-slate-100 uppercase tracking-wider">All Active Job Listings</h3>
                  <Pill variant="warning" className="text-xs font-black px-3 py-1 tracking-wide">
                    {jobs.length} Posts
                  </Pill>
                </div>

                {jobs.length === 0 ? (
                  <div className="text-center py-20 bg-white/80 dark:bg-slate-900/60 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 shadow-sm">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4">
                      <Briefcase size={24} className="text-indigo-500" strokeWidth={1.8} />
                    </div>
                    <h4 className="font-black text-slate-800 dark:text-slate-250 mb-1.5">No open jobs found</h4>
                    <p className="text-xs font-semibold max-w-sm mx-auto leading-relaxed">Companies can draft and publish career postings directly from their workspace dashboard.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {jobs.map(j => (
                      <Card key={j._id} hover className="!p-4.5 flex flex-col justify-between relative overflow-hidden">
                        <div className="flex justify-between items-start gap-3">
                          <div className="min-w-0">
                            <h4 className="font-extrabold text-base text-slate-805 dark:text-white leading-tight mb-1 truncate">{j.title}</h4>
                            <span className="text-xs text-indigo-500 dark:text-indigo-400 font-bold block mb-3.5">{j.companyName}</span>
                            
                            <div className="flex gap-2 flex-wrap items-center text-[11px] text-slate-400 font-semibold">
                              <span className="bg-amber-500/10 border border-amber-500/35 text-amber-600 dark:text-amber-400 text-[10px] font-black rounded-md px-2 py-0.5 uppercase tracking-wide">
                                {j.type}
                              </span>
                              {j.location && <span className="flex items-center gap-1">📍 {j.location}</span>}
                              {j.salary && <span className="flex items-center gap-1">💰 {j.salary}</span>}
                            </div>
                          </div>

                          <button 
                            onClick={() => deleteJob(j._id)} 
                            className="w-7 h-7 rounded-lg bg-red-500/10 border border-transparent hover:border-red-500/35 hover:bg-red-500/20 flex items-center justify-center text-red-500 transition-all shrink-0 hover:scale-105"
                            title="Delete Job"
                          >
                            <Trash2 size={13} strokeWidth={2.2} />
                          </button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB: SETTINGS ── */}
            {tab === 'settings' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Environmental Configuration Card */}
                <Card className="lg:col-span-8 !p-6 md:!p-8">
                  <div className="flex items-center gap-2.5 mb-2">
                    <Key size={18} className="text-indigo-500 animate-pulse" />
                    <h3 className="font-extrabold text-base text-slate-805 dark:text-slate-100 uppercase tracking-wider">System Environmental Config</h3>
                  </div>
                  <p className="text-xs text-slate-450 dark:text-slate-500 mb-6 font-semibold">
                    Platform configurations are securely loaded as **read-only** from environment credentials. To update values, modify your project deployment <code className="bg-slate-150 dark:bg-slate-800/80 px-1.5 py-0.5 rounded font-black text-[11px] border dark:border-slate-800">.env</code> keys.
                  </p>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {[
                      ['Platform Admin Secret', 'ADMIN_SECRET', settings.adminSecret, 'Used at API promotion gateways to verify administrative clearance.'],
                      ['NextAuth JWT Secret', 'NEXTAUTH_SECRET', '<NEXTAUTH_SECRET>', 'Encrypts session tokens across social OAuth callbacks.'],
                      ['Platform Title Name', 'PLATFORM_NAME', settings.platformName, 'Global branding identity tag injected into SEO head layouts.'],
                      ['Mongo Connection URI', 'MONGODB_URI', '<MONGODB_URI>', 'Secure cloud Atlas cluster connection endpoint.'],
                      ['Inference Groq API Key', 'GROQ_API_KEY', '<GROQ_API_KEY>', 'Authentication credential enabling LangChain LLM execution.'],
                    ].map(([label, envKey, placeholder, desc]) => (
                      <div key={envKey} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{label}</span>
                            <code className="text-[10px] bg-indigo-500/10 dark:bg-indigo-500/20 border border-indigo-500/15 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded font-mono font-semibold tracking-wide">{envKey}</code>
                          </div>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold leading-relaxed">{desc}</p>
                        </div>
                        
                        <div className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto justify-end">
                          <div className="relative flex items-center bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800/80 rounded-xl px-3 py-1.5 min-w-0 flex-1 sm:min-w-[210px] max-w-[250px] shadow-inner">
                            <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 truncate pr-5 select-all">
                              {visibleKeys[envKey] ? placeholder : '••••••••••••••••'}
                            </span>
                            <button 
                              onClick={() => toggleKeyVisibility(envKey)}
                              className="absolute right-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-250 p-0.5 transition-colors focus:outline-none"
                              title={visibleKeys[envKey] ? "Hide Secret" : "Show Secret"}
                            >
                              {visibleKeys[envKey] ? <EyeOff size={12} strokeWidth={2.2} /> : <Eye size={12} strokeWidth={2.2} />}
                            </button>
                          </div>
                          
                          <button 
                            onClick={() => copyToClipboard(placeholder, envKey)}
                            className="w-8.5 h-8.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-900/60 text-slate-500 dark:text-slate-450 flex items-center justify-center transition-all shrink-0 active:scale-95 hover:text-slate-800 dark:hover:text-slate-200"
                            title="Copy Config Value"
                          >
                            {copiedKey === envKey ? <Check size={14} className="text-emerald-500" strokeWidth={2.5} /> : <Copy size={13} strokeWidth={2.2} />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* API Promotion Panel Card */}
                <Card className="lg:col-span-4 !p-6 md:!p-8">
                  <div className="flex items-center gap-2 mb-3">
                    <ShieldAlert className="w-5 h-5 text-indigo-500" strokeWidth={2.2} />
                    <h3 className="font-extrabold text-base text-slate-805 dark:text-slate-100 uppercase tracking-wider">Promote Account</h3>
                  </div>
                  <p className="text-xs text-slate-450 dark:text-slate-400 font-semibold leading-relaxed mb-4">
                    To assign administrative clearance to any platform account without database access, execute an HTTP POST call to the promote gateway:
                  </p>
                  
                  <div className="relative">
                    <pre className="bg-slate-950 dark:bg-slate-950 text-indigo-300 font-mono text-[11px] p-4 rounded-xl border border-indigo-500/10 overflow-x-auto whitespace-pre leading-relaxed select-all">
{`POST /api/admin/make-admin
Content-Type: application/json

{
  "email": "your@email.com",
  "secret": "prepedge_admin_2024"
}`}
                    </pre>
                    <button 
                      onClick={() => copyToClipboard(`{"email": "your@email.com", "secret": "prepedge_admin_2024"}`, 'api-code')}
                      className="absolute top-3 right-3 w-7 h-7 bg-white/5 border border-white/10 hover:bg-white/10 rounded-lg flex items-center justify-center text-white/70 transition-all active:scale-95"
                      title="Copy Payload"
                    >
                      {copiedKey === 'api-code' ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                    </button>
                  </div>
                </Card>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function getAuthorInitials(name) {
  return (name || 'U').split(' ').map(n => n.charAt(0)).join('').toUpperCase().slice(0, 2);
}

export default function AdminPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center flex-col gap-4 min-h-[500px] text-slate-400 dark:text-slate-500">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 border-4 border-slate-200 dark:border-slate-800 rounded-full animate-pulse" />
        </div>
        <p className="text-sm font-bold tracking-wide">Initializing secure shell...</p>
      </div>
    }>
      <AdminPageInner />
    </Suspense>
  );
}
