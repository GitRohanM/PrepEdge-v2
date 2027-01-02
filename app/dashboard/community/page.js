'use client';

import { useRef, useState } from 'react';
import { ArrowBigUp, MessageSquare } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { FormDialog } from '@/components/ui/form-dialog';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import PulseHeart from '@/components/ui/react-bits/PulseHeart';
import { LoadMore, usePagedList } from '@/components/ui/use-paged-list';
import { DemoNote } from '@/components/demo/DemoNote';
import { DEMO, problemClass } from '@/lib/demo/mode';
import { topicName } from '@/lib/wording';
import { postTopics } from '@/lib/learning/community';
import { sendJson } from '@/lib/send-json';
import '../connect.css';

const blank = { title: '', body: '', category: 'General' };
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]];

function ago(date) {
  const seconds = (Date.now() - new Date(date)) / 1000;
  const [unit, size] = units.find(([, length]) => seconds >= length) || [];
  return unit ? relative.format(-Math.floor(seconds / size), unit) : 'just now';
}

function Byline({ author, date }) {
  const role = author?.currentCompany || (author?.accountType === 'interviewer' && 'Expert');
  return <p className="connect-facts"><b>{author?.name || 'Former member'}</b>{role && <span>{role}</span>}{date && <span>{ago(date)}</span>}</p>;
}

function WritePost({ onPosted }) {
  const [form, setForm] = useState(blank);
  const field = name => ({ value: form[name], onChange: event => setForm({ ...form, [name]: event.target.value }) });
  async function publish() {
    const data = await sendJson('/api/community/posts', 'POST', form);
    setForm(blank);
    onPosted(data.post);
  }
  return (
    <FormDialog trigger="Write a post" title="Write a post" description="Everyone on PrepEdge can see your name with it." action="Publish post" busyAction="Publishing…" onSubmit={publish}>
      <label className="tool-field">Title<input required minLength={5} maxLength={200} {...field('title')} /></label>
      <label className="tool-field">Topic<select {...field('category')}>{postTopics.map(topic => <option key={topic} value={topic}>{topicName(topic)}</option>)}</select></label>
      <label className="tool-field">Your post<textarea required minLength={10} maxLength={5000} rows={6} {...field('body')} /></label>
    </FormDialog>
  );
}

function Delete({ what, text, onDelete }) {
  return <FormDialog trigger="Delete" triggerLabel={'Delete ' + what} triggerClass="delete-own" title={`Delete ${what}?`} description={text} action="Delete" busyAction="Deleting…" danger onSubmit={onDelete} />;
}

function Post({ post, onChange, onRemove }) {
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const voting = useRef(false);
  const count = post.replies?.length || 0;

  async function vote() {
    if (voting.current) return;
    voting.current = true;
    setError('');
    // It counts at once, and goes back if it couldn't be saved. Only the vote is changed, so a reply sent meanwhile stays.
    const { _id, upvotes = 0, voted = false } = post;
    onChange({ _id, voted: !voted, upvotes: Math.max(0, upvotes + (voted ? -1 : 1)) });
    try {
      const saved = await sendJson('/api/community/reply', 'PUT', { postId: _id });
      onChange({ _id, upvotes: saved.upvotes, voted: saved.voted });
    } catch (problem) {
      onChange({ _id, upvotes, voted });
      setError(problem.message);
    }
    voting.current = false;
  }

  async function send(event) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError('');
    try {
      const data = await sendJson('/api/community/reply', 'POST', { postId: post._id, body: reply });
      setReply('');
      onChange(data.post);
    } catch (problem) {
      setError(problem.message);
    }
    setSending(false);
  }

  return (
    <li>
      <article aria-label={post.title}>
        <Byline author={post.author} date={post.createdAt} />
        <h2>{post.title}</h2>
        <p className={open ? 'post-body' : 'post-body is-short'}>{post.body}</p>
        <div className="post-actions">
          <PulseHeart label="Helpful" count={post.upvotes || 0} voted={!!post.voted} onClick={vote}><ArrowBigUp size={22} aria-hidden="true" /></PulseHeart>
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><MessageSquare size={18} aria-hidden="true" /> {open ? 'Close' : count ? `Read and see ${count} ${count === 1 ? 'reply' : 'replies'}` : 'Read and reply'}</button>
          <span>{post.isPinned && 'Pinned, '}{topicName(post.category)}</span>
          {post.mine && <Delete what="your post" text={count ? 'Its replies go too. Nobody can bring them back.' : 'Nobody can bring it back.'}
            onDelete={async () => { await sendJson('/api/community/posts', 'DELETE', { postId: post._id }); onRemove(); }} />}
        </div>
        {open && (
          <div className="post-replies">
            {count > 0 && <ul aria-label="Replies">{post.replies.map(item => <li key={item._id}><Byline author={item.author} date={item.createdAt} /><p>{item.body}</p>
              {item.mine && <Delete what="your reply" text="Nobody can bring it back." onDelete={async () => onChange((await sendJson('/api/community/reply', 'DELETE', { postId: post._id, replyId: item._id })).post)} />}</li>)}</ul>}
            <DemoNote />
            <form onSubmit={send}>
              <label className="tool-field">Your reply<textarea required minLength={3} maxLength={2000} rows={3} value={reply} disabled={sending} onChange={event => setReply(event.target.value)} /></label>
              <button type="submit" className="ink-button small" disabled={DEMO || sending || !reply.trim()}>{sending ? 'Sending…' : 'Send reply'}</button>
            </form>
          </div>
        )}
        {error && <p className={problemClass(error)} role="alert">{error}</p>}
      </article>
    </li>
  );
}

export default function CommunityPage() {
  const [topic, setTopic] = useState('');
  const list = usePagedList('/api/community/posts' + (topic ? '?category=' + encodeURIComponent(topic) : ''), 'posts');
  const change = post => list.setItems(all => all.map(item => item._id === post._id ? { ...item, ...post } : item));

  function posted(post) {
    // A post on another topic would be hidden by the filter, so go back to every topic.
    if (topic && topic !== post.category) setTopic('');
    else list.setItems(all => [post, ...all]);
  }

  return (
    <div className="tool-page connect-page">
      <header><div><h1>Community</h1><p>Ask a question, or share what happened in your interview.</p></div><WritePost onPosted={posted} /></header>
      <div className="connect-filters">
        <label className="tool-field">Topic<select value={topic} onChange={event => setTopic(event.target.value)}><option value="">All topics</option>{postTopics.map(name => <option key={name} value={name}>{topicName(name)}</option>)}</select></label>
      </div>
      {list.status === 'failed' ? <ErrorCard message="We couldn’t load the posts." onRetry={list.retry} />
        : list.status === 'loading' ? <SkeletonCard label="Loading posts" />
        : !list.items.length ? <EmptyState icon={MessageSquare} title={topic ? 'No posts on this topic' : 'No posts yet'} description="Write the first one. A question is a good way to start." />
        : <>
          <ul className="connect-list">{list.items.map(post => <Post key={post._id} post={post} onChange={change} onRemove={() => list.setItems(all => all.filter(item => item._id !== post._id))} />)}</ul>
          <LoadMore list={list} label="Show more posts" />
        </>}
    </div>
  );
}
