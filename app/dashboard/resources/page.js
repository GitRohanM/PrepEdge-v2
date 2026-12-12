'use client';
import { useState, useEffect, useCallback } from 'react';
import { ErrorCard } from '@/components/ui/error-card';
import { Card } from '@/components/ui/PrepCard';
import { GradientButton } from '@/components/ui/GradientButton';
import { Pill } from '@/components/ui/Pill';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, BookOpen, Video, FileText, Globe, ExternalLink, Star, X, Tag } from 'lucide-react';
import toast from 'react-hot-toast';

const CATEGORIES = ['All', 'DSA & Algorithms', 'System Design', 'Frontend', 'Backend', 'Data Science', 'DevOps', 'Behavioural', 'Resume & Career', 'Interview Experiences', 'Tools & Cheatsheets'];
const TYPES = ['All', 'article', 'pdf', 'video', 'tool', 'github', 'other'];

const TYPE_ICONS = {
  article: FileText,
  pdf: BookOpen,
  video: Video,
  tool: Globe,
  github: Globe,
  other: ExternalLink
};

export default function ResourcesPage() {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [category, setCategory] = useState('All');
  const [type, setType] = useState('All');
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: '', url: '', description: '', type: 'article', category: 'DSA & Algorithms', tags: '' });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (category !== 'All') params.set('category', category);
    if (type !== 'All') params.set('type', type);
    if (search) params.set('q', search);
    fetch(`/api/resources?${params}`, { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (d.success) setResources(d.resources || []);
        setLoading(false);
      })
      .catch(() => {
        setError('Failed to load resources.');
        setLoading(false);
      });
  }, [category, type, search]);

  useEffect(() => {
    load();
  }, [load]);

  const addResource = async () => {
    if (!form.title || !form.url) {
      toast.error('Title and URL are required');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/resources', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, tags: form.tags.split(',').map(t => t.trim()).filter(Boolean) })
      });
      const data = await res.json();
      if (data.success) {
        setResources(r => [data.resource, ...r]);
        setAdding(false);
        setForm({ title: '', url: '', description: '', type: 'article', category: 'DSA & Algorithms', tags: '' });
        toast.success(data.message || 'Resource submitted successfully!');
      } else {
        toast.error(data.message || 'Failed to submit resource');
      }
    } catch (err) {
      toast.error('An error occurred. Please try again.');
    } finally {
      setSaving(false);
    }
  };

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
            Learning <span className="gradient-text">Resources</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Free learning materials, cheat sheets, and toolkits shared by the community.
          </p>
        </div>

        <GradientButton
          onClick={() => setAdding(!adding)}
          size="sm"
          className="shadow-md shadow-blue-500/10"
        >
          {adding ? 'Close Panel' : '+ Share a Resource'}
        </GradientButton>
      </div>

      <AnimatePresence>
        {adding && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <Card className="border-l-4" style={{ borderLeftColor: '#3b82f6' }}>
              <div className="space-y-4">
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Share a Resource</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Title <span className="text-[#3b82f6]">*</span></Label>
                    <Input value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Striver's SDE Sheet" className="rounded-xl" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">URL <span className="text-[#3b82f6]">*</span></Label>
                    <Input value={form.url} onChange={e => set('url', e.target.value)} placeholder="https://..." className="rounded-xl" />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Type</Label>
                    <select
                      className="w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-[#0f172a] bg-white dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                      style={{ borderColor: 'rgba(0,0,0,0.07)' }}
                      value={form.type}
                      onChange={e => set('type', e.target.value)}
                    >
                      {TYPES.filter(t => t !== 'All').map(t => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Category</Label>
                    <select
                      className="w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-[#0f172a] bg-white dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                      style={{ borderColor: 'rgba(0,0,0,0.07)' }}
                      value={form.category}
                      onChange={e => set('category', e.target.value)}
                    >
                      {CATEGORIES.filter(c => c !== 'All').map(c => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Tags</Label>
                    <Input value={form.tags} onChange={e => set('tags', e.target.value)} placeholder="free, must-read" className="rounded-xl" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Description</Label>
                  <Textarea value={form.description} onChange={e => set('description', e.target.value)} placeholder="What's this resource about?" className="min-h-[70px] rounded-xl text-sm" />
                </div>
                <div className="flex gap-2.5 pt-2">
                  <button
                    onClick={() => setAdding(false)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all border border-transparent shadow-sm"
                  >
                    Cancel
                  </button>
                  <GradientButton
                    onClick={addResource}
                    disabled={saving}
                    className="flex-[2] py-2.5 text-xs font-bold"
                  >
                    {saving ? 'Sharing...' : 'Share Resource'}
                  </GradientButton>
                </div>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters Form */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search resources..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200 placeholder:text-[#94a3b8]"
            style={{ borderColor: 'rgba(0,0,0,0.07)' }}
          />
        </div>
        <div className="flex gap-2">
          <select
            className="px-4 py-2.5 rounded-xl border text-sm font-semibold text-[#0f172a] bg-white dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 w-40"
            style={{ borderColor: 'rgba(0,0,0,0.07)' }}
            value={type}
            onChange={e => setType(e.target.value)}
          >
            {TYPES.map(t => (
              <option key={t} value={t}>{t === 'All' ? 'All Types' : t.toUpperCase()}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Category Filter Chips */}
      <div className="flex gap-1.5 flex-wrap overflow-x-auto pb-1">
        {CATEGORIES.map(c => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border shrink-0 ${
              category === c
                ? 'bg-indigo-50 dark:bg-indigo-950/30 text-[#4f46e5] border-indigo-200 dark:border-indigo-900'
                : 'text-[#475569] dark:text-slate-400 bg-white dark:bg-slate-900 hover:bg-slate-50 border-slate-100 dark:border-slate-800'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorCard message={error} onRetry={() => { setError(null); load(); }} />
      ) : loading ? (
        <div className="text-center py-16 text-slate-450 dark:text-slate-500 font-semibold">Loading resources...</div>
      ) : resources.length === 0 ? (
        <Card className="py-16 text-center border-2 border-dashed border-slate-200 dark:border-slate-800">
          <div className="flex justify-center mb-4">
            <div className="w-14 h-14 rounded-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center border border-slate-100 dark:border-slate-850">
              <BookOpen className="w-6 h-6 text-slate-400" />
            </div>
          </div>
          <h3 className="font-extrabold text-slate-900 dark:text-white mb-2">No resources yet</h3>
          <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold">Be the first to share a resource with the community!</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {resources.map((r) => {
            const Icon = TYPE_ICONS[r.type] || FileText;
            return (
              <Card key={r._id} hover className="flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-slate-800 flex items-center justify-center flex-shrink-0 shadow-sm">
                      <Icon size={20} className="text-indigo-500 dark:text-indigo-400" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {r.isApproved === false ? (
                        <Pill variant="warning">Pending Review</Pill>
                      ) : (
                        <Pill variant="success">Free</Pill>
                      )}
                      <Pill variant="info">{r.category.split(' & ')[0]}</Pill>
                    </div>
                  </div>

                  <h3 className="text-[14px] font-bold text-[#0f172a] dark:text-white mb-1.5 leading-snug line-clamp-2">
                    {r.title}
                  </h3>

                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[11px] text-[#94a3b8] font-bold uppercase tracking-wider">
                      {r.type}
                    </span>
                    <span className="flex items-center gap-0.5 text-[11px] text-amber-500 font-semibold ml-auto">
                      <Star size={11} className="fill-amber-400 text-amber-450" /> 4.8
                    </span>
                  </div>

                  <p className="text-[12px] text-[#475569] dark:text-slate-400 leading-relaxed mb-4 line-clamp-3 font-semibold">
                    {r.description}
                  </p>

                  {/* Tags */}
                  {r.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-4">
                      {r.tags.map((tag) => (
                        <span key={tag} className="px-2 py-0.5 bg-slate-50 dark:bg-slate-800/80 rounded-md text-[10px] text-slate-500 dark:text-slate-400 font-bold flex items-center gap-0.5 border border-slate-100 dark:border-slate-800/50">
                          <Tag size={8} /> {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <a
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block w-full text-decoration-none mt-auto"
                >
                  <GradientButton size="sm" fullWidth className="gap-1.5 font-bold">
                    Open <ExternalLink size={12} />
                  </GradientButton>
                </a>
              </Card>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
