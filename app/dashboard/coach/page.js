'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SendHorizontal } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { Confirm } from '@/components/practice/Confirm';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { RichText } from '@/components/student/rich-text';
import { handleUpgradeRequired } from '@/lib/handle-upgrade-required';
import { fetchWithSession } from '@/lib/fetch-with-session';
import '../tools.css';

const MAX_MESSAGE = 2000;
const topics = ['Explain closures', 'Explain the event loop', 'Explain useEffect', 'Explain JWT', 'How do I use the STAR method?', 'Help me start a system design answer'];

const post = body => fetchWithSession('/api/users/coach', {
  method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

export default function CoachPage() {
  const router = useRouter();
  const user = useWorkspaceUser();
  const memory = user?.planSummary?.limits?.coachMemoryEnabled;
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [replying, setReplying] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState('');
  const list = useRef(null);
  const box = useRef(null);
  const busy = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchWithSession('/api/users/coach', { credentials: 'include', signal: controller.signal })
      .then(response => response.json())
      .then(data => {
        if (controller.signal.aborted) return;
        if (!data.success) return setHistory('failed');
        setMessages((data.messages || []).map(({ role, content }) => ({ role, content })));
        setHistory('ready');
      })
      .catch(() => { if (!controller.signal.aborted) setHistory('failed'); });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages, replying]);

  async function send(text) {
    const message = text.trim();
    if (!message || busy.current || history !== 'ready') return;
    busy.current = true;
    setReplying(true);
    setError('');
    setInput('');
    setMessages(all => [...all, { role: 'user', content: message }]);
    // An unanswered message goes back in the box, so nothing has to be typed twice.
    const giveBack = problem => {
      setMessages(all => all.slice(0, -1));
      setInput(message);
      setError(problem);
    };
    try {
      const response = await post({ message });
      const data = await response.json();
      if (handleUpgradeRequired(response, data, router)) giveBack('');
      else if (!data.success) giveBack(data.message || 'The coach couldn’t reply. Please try again.');
      else setMessages(all => [...all, { role: 'assistant', content: data.reply }]);
    } catch {
      giveBack('We couldn’t reach the coach. Check your internet and try again.');
    }
    busy.current = false;
    setReplying(false);
    box.current?.focus();
  }

  async function clear() {
    setError('');
    try {
      const data = await (await post({ message: 'clear', clearMemory: true })).json();
      if (!data.success) throw new Error();
      setMessages([]);
    } catch {
      setError('We couldn’t clear the conversation. Please try again.');
    }
  }

  return (
    <div className="coach-page">
      <header>
        <div>
          <h1>AI coach</h1>
          <p>{memory ? 'Your coach remembers this conversation until you clear it.' : <>On the Free plan, your coach treats each message on its own. <Link className="text-link" href="/dashboard/billing">Pro adds memory</Link></>}</p>
        </div>
        {messages.length > 0 && <button type="button" className="text-link" disabled={replying} onClick={() => setClearing(true)}>Clear conversation</button>}
      </header>

      <div className="coach-messages" ref={list}>
        {history === 'loading' && <SkeletonCard label="Loading your conversation" />}
        {history === 'failed' && <ErrorCard compact message="We couldn’t load your conversation." onRetry={() => { setHistory('loading'); setAttempt(n => n + 1); }} />}
        {history === 'ready' && !messages.length && (
          <div className="coach-start">
            <h2>What do you want to get better at?</h2>
            <p>Ask about a topic, or paste an interview answer and ask how to improve it.</p>
            <div>{topics.map(topic => <button type="button" key={topic} onClick={() => send(topic)}>{topic}</button>)}</div>
          </div>
        )}
        <ol role="log" aria-label="Conversation">
          {messages.map(({ role, content }, i) => (
            <li key={i} className={role === 'user' ? 'from-you' : 'from-coach'}>
              <span className="sr-only">{role === 'user' ? 'You said' : 'Coach said'}</span>
              {role === 'user' ? <p>{content}</p> : <RichText text={content} />}
            </li>
          ))}
        </ol>
        {replying && <p className="coach-thinking" role="status">Your coach is thinking…</p>}
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      <form onSubmit={event => { event.preventDefault(); send(input); }}>
        <label className="sr-only" htmlFor="coach-message">Message your coach</label>
        <textarea id="coach-message" ref={box} rows={1} maxLength={MAX_MESSAGE} value={input} placeholder="Ask your coach…" disabled={history !== 'ready'}
          onChange={event => setInput(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(input); } }} />
        <button type="submit" className="ink-button" aria-label="Send message" disabled={!input.trim() || replying || history !== 'ready'}><SendHorizontal size={20} aria-hidden="true" /></button>
      </form>
      {clearing && <Confirm title="Clear this conversation?" text="Your coach will forget it. This can’t be undone." action="Clear conversation" onConfirm={clear} onClose={() => setClearing(false)} />}
    </div>
  );
}
