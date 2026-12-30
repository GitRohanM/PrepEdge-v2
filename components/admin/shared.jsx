import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, RefreshCw, Search, X } from 'lucide-react';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { EmptyState } from '@/components/ui/empty-state';
import { problemClass } from '@/lib/demo/mode';
import { BOOKING_ZONE } from '@/lib/bookings/booking-time';
import { fetchWithSession } from '@/lib/fetch-with-session';

export const number = n => n == null ? '—' : n.toLocaleString('en-IN');
export const percent = n => n == null ? '—' : n + '%';
export function dateLabel(date, time = false) {
  if (!date || !Number.isFinite(Date.parse(date))) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: BOOKING_ZONE,
    ...(time && { hour: 'numeric', minute: '2-digit' }),
  }).format(new Date(date)) + (time ? ' IST' : '');
}

async function request(url, options) {
  const response = await fetchWithSession(url, { credentials: 'include', cache: 'no-store', ...options });
  const data = await response.json();
  if (response.ok === false || !data.success) throw new Error(data.message || 'Request failed. Please try again.');
  return data;
}

export function useAdminData(url) {
  const [result, setResult] = useState({});
  const [revision, bump] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    request(url, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setResult({ data, url, revision }); })
      .catch(() => { if (!controller.signal.aborted) setResult({ failed: true, url, revision }); });
    return () => controller.abort();
  }, [url, revision]);

  const retry = () => bump(value => value + 1);
  const loading = result.url !== url || revision !== result.revision;
  const pending = loading ? <SkeletonCard label="Loading admin data" className="h-48" /> :
    result.failed ? <ErrorCard message="Couldn’t load this section. Check your connection and access." onRetry={retry} /> : null;
  return { data: pending ? null : result.data, pending, loading, retry };
}

export function Heading({ title, description, state, children }) {
  return <header className="adm-heading">
    <div><h1>{title}</h1><p>{description}</p></div>
    <div className="adm-actions">{children}
      <button type="button" className="outline-button" disabled={state.loading} onClick={state.retry}>
        <RefreshCw size={16} aria-hidden="true" /> Refresh
      </button>
    </div>
  </header>;
}

export function Tag({ tone = '', children }) {
  return <span className="adm-tag" data-tone={tone}>{children}</span>;
}

export function Modal({ title, trigger, label, primary, endpoint, method, onSaved, children }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(body, message) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await request('/api/admin/' + endpoint, {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      setOpen(false);
      onSaved(result.warning || message, !!result.warning);
    } catch (err) {
      setError(err instanceof SyntaxError || err instanceof TypeError ? 'Could not save. Check your connection and retry.' : err.message);
    } finally {
      setBusy(false);
    }
  }
  return <Dialog.Root open={open} onOpenChange={value => {
    if (!busy) { setOpen(value); setError(''); }
  }}>
    <Dialog.Trigger className={primary ? 'ink-button small' : 'outline-button'} aria-label={label}>{trigger}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="practice-mask" />
      <Dialog.Content className="room-theme adm-dialog" aria-describedby={undefined}>
        <div className="adm-dialog-title">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close className="icon-action" disabled={busy} aria-label="Close dialog"><X size={20} /></Dialog.Close>
        </div>
        {children({ save, busy, close: () => setOpen(false) })}
        {error && <p className={problemClass(error)} role="alert">{error}</p>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function Confirm({ action, children, busy, onConfirm, onCancel, danger = false }) {
  return <div className="adm-confirm">
    <p>{children}</p>
    <div className="adm-actions">
      <button className="ink-button small" data-danger={danger} disabled={busy} onClick={onConfirm}>
        {busy ? 'Saving…' : action}
      </button>
      <button className="outline-button" disabled={busy} onClick={onCancel}>Cancel</button>
    </div>
  </div>;
}

export function Collection({ endpoint, listKey = endpoint, title, description, search, filters = [],
  initial = {}, columns, empty, render, action, children }) {
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState({ ...initial, page: 1, limit: 10 });
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const id = setTimeout(() => setQuery(prev => prev.search === term.trim() || (!prev.search && !term.trim())
      ? prev : { ...prev, search: term.trim(), page: 1 }), 250);
    return () => clearTimeout(id);
  }, [term]);

  const state = useAdminData('/api/admin/' + endpoint + '?' + new URLSearchParams(query));
  const page = state.data?.pagination;
  const rows = state.data?.[listKey];
  const change = fields => {
    setNotice(null);
    setQuery(prev => ({ ...prev, page: 1, ...fields }));
  };
  const onSaved = (message, warning) => {
    setNotice({ message, warning });
    state.retry();
  };
  return <>
    <Heading title={title} description={description} state={state}>{action?.(onSaved)}</Heading>
    {children}
    <section className="adm-collection" aria-label={title}>
      <div className="adm-filters">
        <label><Search size={19} aria-hidden="true" /><input type="search" aria-label={search} placeholder={search}
          value={term} maxLength={100} onChange={e => { setNotice(null); setTerm(e.target.value); }} /></label>
        {filters.map(([key, name, options]) =>
          <select key={key} aria-label={name} value={query[key] ?? ''}
            onChange={e => change({ [key]: e.target.value })}>
            {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>)}
      </div>
      {notice && <p role="status" className="adm-notice" data-warning={notice.warning}>{notice.message}</p>}
      {state.pending || (!rows.length ? <EmptyState title={empty} description="Refresh or try a different search." /> :
        <>
          <table className="adm-table">
            <thead><tr>{columns.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>{rows.map(row =>
              <tr key={row._id}>{render(row, onSaved).map((cell, i) =>
                <td key={columns[i]} data-label={columns[i]}>{cell}</td>)}</tr>)}</tbody>
          </table>
          <footer className="adm-between">
            <span aria-live="polite">{number((page.page - 1) * page.limit + 1)}–{number((page.page - 1) * page.limit + rows.length)} of {number(page.total)}</span>
            <div className="adm-actions">
              <button className="outline-button" aria-label="Previous page" disabled={page.page <= 1}
                onClick={() => change({ page: page.page - 1 })}><ChevronLeft size={16} /></button>
              Page {page.page} of {page.pages}
              <button className="outline-button" aria-label="Next page" disabled={page.page >= page.pages}
                onClick={() => change({ page: page.page + 1 })}><ChevronRight size={16} /></button>
            </div>
          </footer>
        </>)}
    </section>
  </>;
}
