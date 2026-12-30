'use client';

import { useState } from 'react';
import { BookOpen, ExternalLink, Search } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { FormDialog } from '@/components/ui/form-dialog';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { LoadMore, usePagedList, useSettled } from '@/components/ui/use-paged-list';
import { resourceTopics, resourceTypes } from '@/lib/learning/resources';
import { topicName } from '@/lib/wording';
import { sendJson } from '@/lib/send-json';
import '../connect.css';

const blank = { title: '', url: '', description: '', type: 'article', category: resourceTopics[0], tags: '' };
const typeOptions = Object.entries(resourceTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>);
const topicOptions = resourceTopics.map(topic => <option key={topic} value={topic}>{topicName(topic)}</option>);

function Share({ onShared }) {
  const [form, setForm] = useState(blank);
  const field = name => ({ value: form[name], onChange: event => setForm({ ...form, [name]: event.target.value }) });
  async function share() {
    const tags = form.tags.split(',').map(tag => tag.trim()).filter(Boolean);
    const data = await sendJson('/api/resources', 'POST', { ...form, tags });
    setForm(blank);
    onShared(data.resource, data.message);
  }
  return (
    <FormDialog trigger="Share a resource" title="Share a resource" description="An admin checks each link before other students see it." action="Send for review" busyAction="Sending…" onSubmit={share}>
      <label className="tool-field">Title<input required minLength={3} maxLength={120} {...field('title')} /></label>
      <label className="tool-field">Link<input required type="url" placeholder="https://" {...field('url')} /></label>
      <div className="field-pair">
        <label className="tool-field">Topic<select {...field('category')}>{topicOptions}</select></label>
        <label className="tool-field">Type<select {...field('type')}>{typeOptions}</select></label>
      </div>
      <label className="tool-field">Why is it useful? <small>Optional</small><textarea rows={3} maxLength={500} {...field('description')} /></label>
      <label className="tool-field">Tags <small>Optional, separated by commas</small><input {...field('tags')} /></label>
    </FormDialog>
  );
}

export default function ResourcesPage() {
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  const [type, setType] = useState('');
  const [notice, setNotice] = useState('');
  const search = useSettled(query.trim());
  const params = new URLSearchParams({ ...(search && { search }), ...(topic && { category: topic }), ...(type && { type }) });
  const list = usePagedList('/api/resources?' + params, 'resources');

  function shared(resource, message) {
    list.setItems(all => [resource, ...all]);
    setNotice(message);
  }

  return (
    <div className="tool-page connect-page">
      <header><div><h1>Resources</h1><p>Free study links shared by students and experts.</p></div><Share onShared={shared} /></header>
      <p className="connect-notice" role="status">{notice}</p>
      <div className="connect-filters">
        <label className="tool-field is-wide">Search<input type="search" placeholder="Title, description or tag" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label className="tool-field">Topic<select value={topic} onChange={event => setTopic(event.target.value)}><option value="">All topics</option>{topicOptions}</select></label>
        <label className="tool-field">Type<select value={type} onChange={event => setType(event.target.value)}><option value="">All types</option>{typeOptions}</select></label>
      </div>
      {list.status === 'failed' ? <ErrorCard message="We couldn’t load the resources." onRetry={list.retry} />
        : list.status === 'loading' ? <SkeletonCard label="Loading resources" />
        : !list.items.length ? (params.size
          ? <EmptyState icon={Search} title="No matching resources" description="Try a different search, topic or type." />
          : <EmptyState icon={BookOpen} title="No resources yet" description="Know a link that helped you? Share the first one." />)
        : <>
          <ul className="connect-list">
            {list.items.map(item => (
              <li key={item._id}>
                <h2><a href={item.url} target="_blank" rel="noreferrer">{item.title}<ExternalLink size={17} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a></h2>
                {item.description && <p>{item.description}</p>}
                <p className="connect-facts">
                  <span>{resourceTypes[item.type] || 'Link'}</span><span>{topicName(item.category)}</span>
                  {item.tags?.length > 0 && <span>{item.tags.join(', ')}</span>}
                  {item.isApproved === false && <b className="stage">Waiting for approval. Only you can see this.</b>}
                </p>
              </li>
            ))}
          </ul>
          <LoadMore list={list} label="Show more resources" />
        </>}
    </div>
  );
}
