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
import { MessageSquare, ArrowUp, Pin, Clock, X, MessageCircle, Send, Award, TrendingUp, Users } from 'lucide-react';
import toast from 'react-hot-toast';

const CATEGORIES = ['All', 'General', 'System Design', 'Frontend', 'Backend', 'Behavioural', 'Interview Experiences', 'Tips & Tricks', 'Questions', 'Job Opportunities', 'Success Stories', 'Resources', 'Off Topic'];

const timeAgo = (d) => {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

const sortPosts = (list) => {
  return [...list].sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
};

const leaderboard = [
  { name: 'Karthik Nair', points: 2840, rank: 1 },
  { name: 'Ananya Desai', points: 2650, rank: 2 },
  { name: 'Siddharth Rao', points: 2420, rank: 3 },
  { name: 'Rohan Manav', points: 1890, rank: 4 },
  { name: 'Meera Joshi', points: 1720, rank: 5 }
];

export default function CommunityPage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [category, setCategory] = useState('All');
  const [composing, setComposing] = useState(false);
  const [openPost, setOpenPost] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [newPost, setNewPost] = useState({ title: '', body: '', category: 'General' });
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);

  const load = useCallback((cat = 'All', pg = 1) => {
    setLoading(true);
    const params = cat !== 'All' ? `?category=${encodeURIComponent(cat)}&page=${pg}` : `?page=${pg}`;
    fetch(`/api/community/posts${params}`, { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          if (pg === 1) {
            setPosts(sortPosts(d.posts || []));
          } else {
            setPosts(p => sortPosts([...p, ...(d.posts || [])]));
          }
          setPagination(d.pagination);
        }
        setLoading(false);
      })
      .catch(() => { setLoading(false); setError('Failed to load posts.'); });
  }, []);

  useEffect(() => {
    setPage(1);
    load(category, 1);
  }, [category, load]);

  const submitPost = async () => {
    if (!newPost.title.trim() || !newPost.body.trim()) {
      toast.error('Title and content are required');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/community/posts', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newPost)
      });
      const data = await res.json();
      if (data.success) {
        setPosts(p => sortPosts([data.post, ...p]));
        setComposing(false);
        setNewPost({ title: '', body: '', category: 'General' });
        toast.success('Post published successfully!');
      } else {
        toast.error(data.message || 'Failed to publish post');
      }
    } catch (err) {
      toast.error('An error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitReply = async (postId) => {
    if (!replyText.trim()) return;
    try {
      const res = await fetch('/api/community/reply', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId, body: replyText })
      });
      const data = await res.json();
      if (data.success) {
        setPosts(p => sortPosts(p.map(x => x._id === postId ? data.post : x)));
        setReplyText('');
        if (openPost?._id === postId) setOpenPost(data.post);
        toast.success('Reply posted successfully!');
      } else {
        toast.error(data.message || 'Failed to post reply');
      }
    } catch (err) {
      toast.error('An error occurred while posting reply.');
    }
  };

  const upvote = async (postId) => {
    try {
      const res = await fetch('/api/community/reply', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId })
      });
      const data = await res.json();
      if (data.success) {
        setPosts(p => sortPosts(p.map(x => x._id === postId ? { ...x, upvotes: data.upvotes } : x)));
        toast.success(data.voted ? 'Upvoted post!' : 'Removed upvote');
      } else {
        toast.error(data.message || 'Failed to update vote');
      }
    } catch (err) {
      toast.error('An error occurred while voting.');
    }
  };

  const getAuthorInitials = (name) => {
    return (name || 'U').split(' ').map(n => n.charAt(0)).join('').toUpperCase().slice(0, 2);
  };

  const getAuthorColor = (name) => {
    const colors = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#a855f7', '#0ea5e9'];
    let sum = 0;
    for (let i = 0; i < (name || '').length; i++) {
      sum += name.charCodeAt(i);
    }
    return colors[sum % colors.length];
  };

  const detailPost = posts.find(p => p._id === openPost?._id) || openPost;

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
            PrepEdge <span className="gradient-text">Community</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Connect with fellow students, share experiences, and help each other prepare.
          </p>
        </div>

        <GradientButton
          onClick={() => {
            setComposing(!composing);
            setOpenPost(null);
          }}
          size="sm"
          className="shadow-md shadow-blue-500/10"
        >
          {composing ? 'Close Composer' : '+ New Post'}
        </GradientButton>
      </div>

      <AnimatePresence>
        {composing && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <Card className="border-l-4" style={{ borderLeftColor: '#a855f7' }}>
              <div className="space-y-4">
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Create a Post</h3>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Title</Label>
                    <Input
                      value={newPost.title}
                      onChange={e => setNewPost({ ...newPost, title: e.target.value })}
                      placeholder="Title — what's this about?"
                      className="font-semibold rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Category</Label>
                      <select
                        className="w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-[#0f172a] bg-white dark:bg-slate-900 dark:text-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                        style={{ borderColor: 'rgba(0,0,0,0.07)' }}
                        value={newPost.category}
                        onChange={e => setNewPost({ ...newPost, category: e.target.value })}
                      >
                        {CATEGORIES.filter(c => c !== 'All').map(c => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase text-[#94a3b8] tracking-wider">Content</Label>
                    <Textarea
                      value={newPost.body}
                      onChange={e => setNewPost({ ...newPost, body: e.target.value })}
                      placeholder="Share your thoughts, question, or experience..."
                      className="min-h-[100px] rounded-xl text-sm"
                    />
                  </div>
                </div>
                <div className="flex gap-2.5 pt-2">
                  <button
                    onClick={() => setComposing(false)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all border border-transparent shadow-sm"
                  >
                    Cancel
                  </button>
                  <GradientButton
                    onClick={submitPost}
                    disabled={submitting}
                    className="flex-[2] py-2.5 text-xs font-bold"
                  >
                    {submitting ? 'Posting...' : 'Post to Community'}
                  </GradientButton>
                </div>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Post Detail Dialog Overlay */}
      <AnimatePresence>
        {openPost && detailPost && (
          <div
            className="fixed inset-0 bg-slate-950/40 dark:bg-slate-950/60 backdrop-blur-sm z-[1000] flex items-center justify-center p-4"
            onClick={() => setOpenPost(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl max-w-xl w-full max-h-[85vh] overflow-y-auto shadow-2xl relative"
            >
              <button
                onClick={() => setOpenPost(null)}
                className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 dark:text-slate-500"
              >
                <X size={16} />
              </button>
              
              <div className="p-6 md:p-8 border-b border-slate-100 dark:border-slate-800">
                <div className="flex justify-between items-center mb-3">
                  <Pill variant="purple">{detailPost.category}</Pill>
                </div>
                <h2 className="font-extrabold text-xl text-slate-900 dark:text-white mb-2 leading-snug">{detailPost.title}</h2>
                <p className="text-xs text-slate-450 dark:text-slate-400 mb-4 font-semibold">
                  <strong className="text-slate-800 dark:text-slate-200">{detailPost.author?.name}</strong> · {detailPost.author?.currentCompany || detailPost.author?.role} · {timeAgo(detailPost.createdAt)}
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-355 leading-relaxed whitespace-pre-wrap font-semibold">
                  {detailPost.body}
                </p>
              </div>
              
              <div className="p-6 md:p-8 space-y-4">
                <p className="font-extrabold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <MessageCircle size={16} />
                  <span>{detailPost.replies?.length || 0} Replies</span>
                </p>
                
                <div className="space-y-3">
                  {detailPost.replies?.map((r, i) => (
                    <div
                      key={i}
                      className="bg-slate-50 dark:bg-slate-955/40 rounded-2xl p-4 border border-slate-100 dark:border-slate-800/80"
                    >
                      <p className="text-[10px] text-slate-450 dark:text-slate-400 mb-1.5 font-bold">
                        <strong className="text-slate-800 dark:text-slate-200">{r.author?.name || 'User'}</strong> · {timeAgo(r.createdAt)}
                      </p>
                      <p className="text-xs text-slate-700 dark:text-slate-400 leading-relaxed font-semibold">
                        {r.body}
                      </p>
                    </div>
                  ))}
                </div>
                
                <div className="flex gap-2 pt-2 items-end">
                  <Textarea
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    placeholder="Write a reply..."
                    className="flex-1 min-h-[60px] max-h-24 resize-none text-sm bg-white/50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 rounded-xl"
                  />
                  <GradientButton
                    onClick={() => submitReply(detailPost._id)}
                    disabled={!replyText.trim()}
                    className="px-4 py-2.5 shadow-md shadow-blue-500/5 text-xs font-bold shrink-0 self-end"
                  >
                    <Send size={12} />
                  </GradientButton>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-12 gap-6">
        {/* Left Column: Feed */}
        <div className="col-span-12 lg:col-span-8 space-y-5">
          {/* Category Chips */}
          <div className="flex gap-1.5 flex-wrap overflow-x-auto pb-1">
            {CATEGORIES.map(c => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-xs font-bold border-2 transition-all shadow-sm shrink-0",
                  category === c
                    ? "bg-[#3b82f6] text-white border-[#3b82f6]"
                    : "bg-white dark:bg-slate-900 text-slate-550 border-slate-150 dark:border-slate-800 hover:border-[#3b82f6]/40 hover:text-[#3b82f6] dark:text-slate-400"
                )}
              >
                {c}
              </button>
            ))}
          </div>

          {error ? (
            <ErrorCard message={error} onRetry={() => { setError(null); load(category); }} />
          ) : loading ? (
            <div className="text-slate-400 dark:text-slate-500 font-semibold py-8">Loading posts...</div>
          ) : posts.length === 0 ? (
            <Card className="py-16 text-center border-2 border-dashed border-slate-200 dark:border-slate-800">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center border border-slate-100 dark:border-slate-850">
                  <MessageSquare className="w-6 h-6 text-slate-405" />
                </div>
              </div>
              <h3 className="font-extrabold text-slate-900 dark:text-white mb-2">No posts yet</h3>
              <p className="text-slate-500 dark:text-slate-450 text-xs font-semibold max-w-xs mx-auto">
                Start the conversation! Share your interview experience, tips, or ask a question.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {posts.map(p => {
                const initials = getAuthorInitials(p.author?.name);
                const authorColor = getAuthorColor(p.author?.name);
                return (
                  <Card
                    key={p._id}
                    hover
                    onClick={() => setOpenPost(p)}
                    className="group cursor-pointer !p-5 relative"
                  >
                    {/* Header: User initials / Name */}
                    <div className="flex items-start gap-3 mb-3">
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0 shadow-sm"
                        style={{ background: authorColor }}
                      >
                        {initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[14px] font-bold text-[#0f172a] dark:text-slate-200 truncate">
                            {p.author?.name}
                          </span>
                          <span className="text-[12px] text-[#94a3b8] font-semibold">
                            · {timeAgo(p.createdAt)}
                          </span>
                        </div>
                        <span className="text-[12px] text-[#475569] dark:text-slate-400 font-semibold block truncate">
                          {p.author?.currentCompany || p.author?.role || 'Student'}
                        </span>
                      </div>
                    </div>

                    {/* Content */}
                    <h3 className="text-[15px] font-bold text-[#0f172a] dark:text-white mb-1.5 group-hover:text-[#3b82f6] transition-colors line-clamp-1 leading-snug">
                      {p.title}
                    </h3>
                    <p className="text-[13px] text-[#475569] dark:text-slate-400 leading-relaxed mb-3 line-clamp-3 font-semibold">
                      {p.body}
                    </p>

                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {p.isPinned && (
                        <span className="flex items-center gap-1 text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 px-2 py-0.5 rounded-md border border-amber-100 dark:border-amber-900/30">
                          <Pin size={10} /> Pinned
                        </span>
                      )}
                      <Pill variant={p.category === 'Questions' ? 'warning' : 'blue'}>
                        {p.category}
                      </Pill>
                    </div>

                    {/* Actions footer */}
                    <div className="flex items-center gap-5 pt-3 border-t border-slate-100 dark:border-slate-800/80 mt-3 text-[13px] font-bold text-[#94a3b8]">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          upvote(p._id);
                        }}
                        className="flex items-center gap-1.5 hover:text-blue-500 transition-colors"
                      >
                        <ArrowUp size={15} />
                        <span>{p.upvotes || 0}</span>
                      </button>
                      <button className="flex items-center gap-1.5 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                        <MessageSquare size={15} />
                        <span>{p.replies?.length || 0}</span>
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Load more */}
          {pagination?.hasMore && !loading && (
            <div className="flex justify-center pt-6">
              <GradientButton
                onClick={() => {
                  const next = page + 1;
                  setPage(next);
                  load(category, next);
                }}
                size="md"
                className="shadow-md shadow-blue-500/10 font-bold"
              >
                Load More Posts ({pagination.total - posts.length} remaining)
              </GradientButton>
            </div>
          )}
        </div>

        {/* Right Column: Widgets */}
        <div className="col-span-12 lg:col-span-4 space-y-5">
          {/* Leaderboard */}
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <Award size={18} className="text-amber-500 animate-badge-float" />
              <h3 className="text-base font-bold text-[#0f172a] dark:text-white">
                Sample leaderboard
              </h3>
            </div>
            <div className="space-y-3.5">
              {leaderboard.map((user) => (
                <div key={user.rank} className="flex items-center gap-3">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${user.rank <= 3 ? 'text-white' : 'text-[#94a3b8] bg-slate-100 dark:bg-slate-800'}`}
                    style={user.rank <= 3 ? {
                      background: user.rank === 1 ? '#f59e0b' : user.rank === 2 ? '#94a3b8' : '#cd7f32'
                    } : {}}
                  >
                    {user.rank}
                  </span>
                  <span className="text-[13px] font-semibold text-[#0f172a] dark:text-slate-200 flex-1 truncate">
                    {user.name}
                  </span>
                  <span className="text-[13px] font-black text-[#3b82f6]">
                    {user.points.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Trending Topics */}
          <Card>
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp size={16} className="text-indigo-500" />
              <h3 className="text-sm font-bold text-[#0f172a] dark:text-white">
                Topics to explore
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['System Design', 'Google Interview', 'STAR Method', 'LeetCode Patterns', 'Resume Tips', 'Salary Negotiation', 'Remote Jobs'].map((t) => (
                <Pill key={t} variant="info">
                  {t}
                </Pill>
              ))}
            </div>
          </Card>

          {/* Community Stats */}
          <Card>
            <div className="flex items-center gap-2 mb-3">
              <Users size={16} className="text-indigo-500" />
              <h3 className="text-sm font-bold text-[#0f172a] dark:text-white">
                Sample community stats
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Members', value: '12.4K' },
                { label: 'Posts Today', value: '89' },
                { label: 'Active Now', value: '342' },
                { label: 'Mentors', value: '156' }
              ].map((s) => (
                <div key={s.label} className="text-center py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                  <div className="text-lg font-bold text-[#0f172a] dark:text-white">
                    {s.value}
                  </div>
                  <div className="text-[10px] font-semibold uppercase text-[#94a3b8] tracking-wide mt-0.5">
                    {s.label}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </motion.div>
  );
}
