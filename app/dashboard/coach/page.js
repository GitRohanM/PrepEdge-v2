'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { SendHorizontal } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { Confirm } from '@/components/practice/Confirm';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { RichText } from '@/components/student/rich-text';
import GradualBlur from '@/components/ui/react-bits/GradualBlur';
import LatticeLoader from '@/components/ui/react-bits/LatticeLoader';
import { PlansLink } from '@/components/ui/plans-link';
import SignalOrb from '@/components/ui/react-bits/SignalOrb';
import { limitReached } from '@/lib/payments/plan-limit';
import { fetchWithSession } from '@/lib/fetch-with-session';
import { readLines } from '@/lib/ai/read-lines';
import '../tools.css';

const MAX_MESSAGE = 2000;
const topics = ['Explain closures', 'Explain the event loop', 'Explain useEffect', 'Explain JWT', 'How do I use the STAR method?', 'Help me start a system design answer'];

const post = body => fetchWithSession('/api/users/coach', {
  method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

export default function CoachPage() {
  const user = useWorkspaceUser();
  const memory = user?.planSummary?.limits?.coachMemoryEnabled;
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [replying, setReplying] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState('');
  const [unsent, setUnsent] = useState(''); // a question without a reply, while the box already holds the next one
  const [limited, setLimited] = useState(false); // the error is about the plan
  const list = useRef(null);
  const box = useRef(null);
  const busy = useRef(false);
  const following = useRef(true); // false once the student scrolls by hand
  const settledAt = useRef(0);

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

  // The newest question stays at the top, so a reply can be read from its start while it grows below.
  useEffect(() => {
    const pane = list.current;
    const question = [...pane?.querySelectorAll('.from-you') || []].at(-1);
    if (!question || !following.current) return;
    pane.scrollTop += question.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12;
    settledAt.current = pane.scrollTop;
  }, [messages, replying]);

  async function send(text) {
    const message = text.trim();
    if (!message || busy.current || history !== 'ready') return;
    busy.current = true;
    following.current = true;
    setReplying(true);
    setError('');
    setUnsent('');
    setLimited(false);
    setInput(draft => draft.trim() === message ? '' : draft);
    const asked = [...messages, { role: 'user', content: message }];
    setMessages(asked);
    // Without a whole reply, the message goes back in the box, so nothing has to be typed twice.
    const giveBack = problem => {
      setMessages(messages);
      if (box.current?.value.trim()) setUnsent(message);
      else setInput(message);
      setError(problem);
    };
    try {
      const response = await post({ message });
      if (!response.headers.get('content-type')?.includes('ndjson')) {
        const data = await response.json();
        const limit = limitReached(response, data);
        setLimited(Boolean(limit));
        giveBack(limit || data.message || 'The coach couldn’t reply. Please try again.');
      } else {
        let content = '', end;
        for await (const line of readLines(response)) {
          if (line.text) setMessages([...asked, { role: 'assistant', content: content += line.text }]);
          else end = line;
        }
        if (!end?.done) giveBack(end?.error || 'We lost the connection before the reply finished. Check your internet and try again.');
      }
    } catch {
      giveBack('We couldn’t reach the coach. Check your internet and try again.');
    }
    busy.current = false;
    setReplying(false);
    box.current?.focus();
  }

  async function clear() {
    setError('');
    setUnsent('');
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
        <SignalOrb className="coach-orb" state={replying ? 'thinking' : 'idle'} />
        <div>
          <h1>AI coach</h1>
          <p>{memory ? 'Your coach remembers this conversation until you clear it.' : <>On the Free plan, your coach treats each message on its own. <Link className="text-link" href="/dashboard/billing">Pro adds memory</Link></>}</p>
        </div>
        {messages.length > 0 && <button type="button" className="text-link" disabled={replying} onClick={() => setClearing(true)}>Clear conversation</button>}
      </header>

      <div className="coach-pane">
        <div className="coach-messages" ref={list} onScroll={({ currentTarget: pane }) => { if (Math.abs(pane.scrollTop - settledAt.current) > 40) following.current = false; }}>
          {history === 'loading' && <SkeletonCard label="Loading your conversation" />}
          {history === 'failed' && <ErrorCard compact message="We couldn’t load your conversation." onRetry={() => { setHistory('loading'); setAttempt(n => n + 1); }} />}
          {history === 'ready' && !messages.length && (
            <div className="coach-start">
              <h2>What do you want to get better at?</h2>
              <p>Ask about a topic, or paste an interview answer and ask how to improve it.</p>
              <div>{topics.map(topic => <button type="button" key={topic} onClick={() => send(topic)}>{topic}</button>)}</div>
            </div>
          )}
          {/* While it is busy, screen readers wait and then read the whole reply once. */}
          <div role="log" aria-label="Conversation" aria-busy={replying}><ol>
            {messages.map(({ role, content }, i) => (
              <li key={i} className={role === 'user' ? 'from-you' : 'from-coach'}>
                <span className="sr-only">{role === 'user' ? 'You said' : 'Coach said'}</span>
                {role === 'user' ? <p>{content}</p> : <RichText text={content} />}
              </li>
            ))}
          </ol></div>
          {replying && messages.at(-1)?.role === 'user' && <p className="coach-thinking" role="status"><LatticeLoader label="Your coach is thinking…" /></p>}
        </div>
        <GradualBlur pane={list} />
      </div>

      {(error || unsent) && (
        <p className="form-error" role="alert">{error || 'Your question wasn’t sent.'}{limited && <> <PlansLink /></>}
          {unsent && !limited && <> <button type="button" className="text-link" onClick={() => send(unsent)}>Send “{unsent.length > 60 ? unsent.slice(0, 60).trimEnd() + '…' : unsent}” again</button></>}</p>
      )}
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
