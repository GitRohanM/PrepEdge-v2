'use client';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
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
import { Star, Clock, DollarSign, Trash2, Plus, X, Sparkles, BookOpen } from 'lucide-react';

const SERVICE_TYPES = [
  'Mock Interview',
  'Resume Review',
  'Career Roadmap',
  'Salary Negotiation Coaching',
  'System Design Session',
  'Behavioural Interview Prep',
  'LinkedIn Profile Review',
  'Full Interview Preparation Package'
];

const DURATIONS = ['30', '45', '60', '90', '120'];

const SERVICE_TEMPLATES = {
  'Mock Interview': {
    price: '1499',
    duration: '60',
    description: 'A comprehensive, hands-on 1-on-1 technical mock interview tailored to your target role (Frontend, Backend, or Full Stack). Includes a live coding assessment, system design checkpoints, and 15 minutes of detailed feedback covering problem-solving, communication, and performance improvement.'
  },
  'Resume Review': {
    price: '799',
    duration: '30',
    description: 'Deep-dive review of your resume to make it stand out to top recruiters and clear ATS tracking systems. We will refine your project impact metrics using the Google XYZ formula, optimize bullet points, correct formatting layouts, and structure your experience.'
  },
  'Career Roadmap': {
    price: '999',
    duration: '45',
    description: 'A personalized 1-on-1 career strategy session. We will assess your current skill level, map out your career goals, and build a highly customized, step-by-step preparation plan covering DSA, System Design, and projects to land your dream role.'
  },
  'Salary Negotiation Coaching': {
    price: '1999',
    duration: '45',
    description: 'Strategic guidance on how to negotiate your job offer and maximize your total compensation packages. Learn how to leverage multiple offers, handle equity/stocks vs base pay conversations, and communicate your market value confidently.'
  },
  'System Design Session': {
    price: '1500',
    duration: '60',
    description: 'Interactive system design interview prep covering horizontal scaling, load balancing, microservice architectures, caching, databases, and CAP theorem trade-offs. Learn how to map high-level designs and communicate trade-offs.'
  },
  'Behavioural Interview Prep': {
    price: '999',
    duration: '45',
    description: 'Master behavioral questions using the STAR (Situation, Task, Action, Result) methodology. We will refine your leadership, conflict resolution, and teamwork stories to align perfectly with cultural principles of top tier product companies.'
  },
  'LinkedIn Profile Review': {
    price: '499',
    duration: '30',
    description: 'Transform your LinkedIn profile into a recruiter magnet. We will optimize your headline, about summary, experience bullet points, skills checklist, and build a content strategy to maximize inbound outreach.'
  },
  'Full Interview Preparation Package': {
    price: '4999',
    duration: '120',
    description: 'An all-inclusive, multi-session interview masterclass. Includes a technical mock interview, system design assessment, behavioural preparation, resume deep dive, and a continuous offline support strategy to get you fully job-ready.'
  }
};

export default function ServicesPage() {
  const user = useWorkspaceUser();
  const { items: services, setItems: setServices, loading, failed, retry } = useWorkspaceList(`/api/services?interviewer=${encodeURIComponent(user._id)}`, 'services');
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ type: 'Mock Interview', duration: '60', price: '1499', description: SERVICE_TEMPLATES['Mock Interview'].description });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));


  const handleTypeChange = (type) => {
    const template = SERVICE_TEMPLATES[type] || { price: '', duration: '60', description: '' };
    setForm({
      type,
      price: template.price,
      duration: template.duration,
      description: template.description
    });
  };

  const addService = async () => {
    if (!form.price) return;
    setSaving(true);
    try {
      const res = await fetch('/api/services', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (data.success) {
        setServices(s => [...s, data.service]);
        setAdding(false);
        setForm({ type: 'Mock Interview', duration: '60', price: '1499', description: SERVICE_TEMPLATES['Mock Interview'].description });
      }
    } finally {
      setSaving(false);
    }
  };

  const removeService = async (id) => {
    await fetch('/api/services', {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    setServices(s => s.filter(x => x._id !== id));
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
            My <span className="gradient-text">Services</span> ⭐
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Define what you offer — students browse and book these sessions directly from your public booking profile.
          </p>
        </div>
        <GradientButton
          onClick={() => setAdding(!adding)}
          size="sm"
          className="shadow-md shadow-blue-500/10 gap-1.5 font-bold"
        >
          {adding ? (
            <>
              <X size={14} /> Close
            </>
          ) : (
            <>
              <Plus size={14} /> Add Service
            </>
          )}
        </GradientButton>
      </div>

      <AnimatePresence initial={false}>
        {adding && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <Card className="border-2 border-brand bg-[#3b82f6]/[0.01] dark:bg-[#2f6df0]/[0.01] p-6 space-y-5 shadow-glow mb-6">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <h3 className="font-extrabold text-[#0f172a] dark:text-white text-base">New Service</h3>
                <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                  <Sparkles size={12} className="text-caution" /> Auto-populated templates active
                </span>
              </div>

              <div className="space-y-2">
                <Label htmlFor="service-type" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                  <Star size={13} className="text-info-strong" /> Service Type
                </Label>
                <select id="service-type"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-sm font-semibold text-[#0f172a] dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  value={form.type}
                  onChange={e => handleTypeChange(e.target.value)}
                >
                  {SERVICE_TYPES.map(t => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="duration" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                    <Clock size={13} /> Duration (minutes)
                  </Label>
                  <select id="duration"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-sm font-semibold text-[#0f172a] dark:text-slate-200 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    value={form.duration}
                    onChange={e => set('duration', e.target.value)}
                  >
                    {DURATIONS.map(d => (
                      <option key={d} value={d}>{d} min</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="price" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                    <DollarSign size={13} /> Price (₹) *
                  </Label>
                  <Input id="price"
                    type="number"
                    value={form.price}
                    onChange={e => set('price', e.target.value)}
                    placeholder="e.g. 1500"
                    className="rounded-xl font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="service-description" className="text-xs font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                  <BookOpen size={13} /> Service Description
                </Label>
                <Textarea id="service-description"
                  value={form.description}
                  onChange={e => set('description', e.target.value)}
                  placeholder="What will you cover in this session? Outline deliverables and goals..."
                  rows={4}
                  className="min-h-[100px] rounded-xl font-semibold text-sm"
                />
              </div>

              <div className="flex gap-2.5 justify-end pt-3 border-t border-slate-100 dark:border-slate-850">
                <button
                  onClick={() => setAdding(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 border-none cursor-pointer font-bold text-xs text-slate-700 dark:text-slate-300 transition-colors"
                >
                  Cancel
                </button>
                <GradientButton
                  onClick={addService}
                  disabled={saving || !form.price}
                  className="px-6 h-10 shadow-md shadow-blue-500/10 font-bold"
                >
                  {saving ? 'Saving...' : 'Save Service'}
                </GradientButton>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Services list in 2-column grid */}
      {failed ? (
        <ErrorCard message="We couldn’t load your services." onRetry={retry} />
      ) : loading ? (
        <SkeletonCard label="Loading services" />
      ) : services.length === 0 ? (
        <EmptyState title="No services yet" description="Add a service with your interview format, duration and price." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {services.map(s => (
            <Card key={s._id} className="p-5 flex flex-col justify-between gap-4 shadow-elevated h-full">
              <div className="space-y-2.5 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white leading-tight">
                    {s.type}
                  </h3>
                  <button
                    onClick={() => removeService(s._id)}
                    className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-negative dark:bg-red-500/10 dark:hover:bg-red-500/20 dark:text-red-400 border border-red-100 dark:border-red-550/20 transition-all cursor-pointer hover:scale-[1.03]"
                    title="Remove Service"
                  >
                    <Trash2 size={13.5} />
                  </button>
                </div>

                <div className="flex gap-2 flex-wrap pt-0.5">
                  <Pill variant="success" className="px-2.5 py-0.5 font-extrabold tracking-wider text-[9px] uppercase">
                    ₹{s.price}
                  </Pill>
                  <Pill variant="info" className="px-2.5 py-0.5 font-bold tracking-wider text-[9px] uppercase">
                    {s.duration} min
                  </Pill>
                </div>

                {s.description && (
                  <p className="text-[12.5px] leading-relaxed text-muted-foreground pt-1 border-t border-slate-100/50 dark:border-slate-800/40 mt-2">
                    {s.description}
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </motion.div>
  );
}
