'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { Confirm } from '@/components/practice/Confirm';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { FormDialog } from '@/components/ui/form-dialog';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { problemClass } from '@/lib/demo/mode';
import { PLAN_LIMITS } from '@/lib/payments/plans';
import { sendJson } from '@/lib/send-json';

const durations = ['30', '45', '60', '90', '120'];
// Starting points only. The expert edits the text and price before saving.
const templates = {
  'Mock Interview': ['60', '1499', 'One realistic interview for your target role, then feedback on what went well and what to change.'],
  'Resume Review': ['30', '799', 'We go through your resume together and improve its wording, order and evidence.'],
  'System Design Session': ['60', '1500', 'One design question from requirements to trade-offs, with feedback on how you explained your choices.'],
  'Behavioral Interview Prep': ['45', '999', 'We turn your own experience into clear answers to common behavioral questions.'],
  'Career Roadmap': ['45', '999', 'We look at where you are now, choose a target role and agree on your next steps.'],
  'Salary Negotiation Coaching': ['45', '1999', 'We prepare for your offer conversation and practice what to say.'],
  'LinkedIn Profile Review': ['30', '499', 'We improve your headline, summary and experience so your profile matches the roles you want.'],
};
const fromTemplate = type => ({ type, duration: templates[type][0], price: templates[type][1], description: templates[type][2] });
const first = fromTemplate('Mock Interview');

function AddService({ onAdded }) {
  const [form, setForm] = useState(first);
  const field = name => ({ value: form[name], onChange: event => setForm({ ...form, [name]: event.target.value }) });
  async function add() {
    const data = await sendJson('/api/services', 'POST', form);
    setForm(first);
    onAdded(data.service);
  }
  return (
    <FormDialog trigger="Add a service" title="Add a service" description="Students see this on your booking page." action="Add service" onSubmit={add}>
      <label className="tool-field">Session<select value={form.type} onChange={event => setForm(fromTemplate(event.target.value))}>{Object.keys(templates).map(type => <option key={type}>{type}</option>)}</select></label>
      <div className="field-pair">
        <label className="tool-field">Length<select {...field('duration')}>{durations.map(minutes => <option key={minutes} value={minutes}>{minutes} minutes</option>)}</select></label>
        <label className="tool-field">Price in ₹<input type="number" required min={1} max={50000} step={1} {...field('price')} /></label>
      </div>
      <label className="tool-field">What’s included?<textarea rows={4} maxLength={600} {...field('description')} /></label>
    </FormDialog>
  );
}

export default function ServicesPage() {
  const user = useWorkspaceUser();
  const { items, setItems, loading, failed, retry } = useWorkspaceList('/api/services?interviewer=' + encodeURIComponent(user._id), 'services');
  const [removing, setRemoving] = useState(null);
  const [error, setError] = useState('');

  async function remove({ _id: id }) {
    setError('');
    try {
      await sendJson('/api/services', 'DELETE', { id });
      setItems(all => all.filter(item => item._id !== id));
    } catch (problem) {
      setError(problem.message);
    }
  }

  return (
    <div className="tool-page connect-page">
      <header>
        <div><h1>Services</h1><p>What students can book with you. Elite members pay {PLAN_LIMITS.elite.expertSessionDiscountPct}% less than your price.</p></div>
        <AddService onAdded={service => setItems(all => [...all, service])} />
      </header>
      {error && <p className={problemClass(error)} role="alert">{error}</p>}
      {failed ? <ErrorCard message="We couldn’t load your services." onRetry={retry} />
        : loading ? <SkeletonCard label="Loading services" />
        : !items.length ? <EmptyState icon={Star} title="No services yet" description="Add one so students can book you." />
        : (
          <ul className="connect-list">
            {items.map(service => (
              <li key={service._id} className="connect-row">
                <div>
                  <h2>{service.type}</h2>
                  <p>{service.duration} minutes</p>
                  {service.description && <p className="service-text">{service.description}</p>}
                </div>
                <div className="service-price">
                  <b>₹{Number(service.price).toLocaleString('en-IN')}</b>
                  <button type="button" aria-label={'Remove ' + service.type} onClick={() => setRemoving(service)}>Remove</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      {removing && <Confirm title={`Remove ${removing.type}?`} text="Students can no longer book it. Sessions already booked stay as they are." action="Remove service" onClose={() => setRemoving(null)} onConfirm={() => remove(removing)} />}
    </div>
  );
}
