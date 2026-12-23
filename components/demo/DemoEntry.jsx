'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, LoaderCircle } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { DRAFT_KEY } from '@/components/practice/round';
import { dashboardPath } from '@/lib/dashboard-path';
import { DEMO_ROLES, MAIN_SITE } from '@/lib/demo/mode';
import { sendJson } from '@/lib/send-json';

export function DemoEntry() {
  const [opening, setOpening] = useState('');
  const [error, setError] = useState('');

  async function open(role) {
    if (opening) return;
    setOpening(role);
    setError('');
    try {
      const { user } = await sendJson('/api/auth/demo', 'POST', { role });
      localStorage.removeItem(DRAFT_KEY); // an unfinished answer belongs to the previous visit
      // A full page load, so nothing from the previous role stays on screen.
      window.location.assign(dashboardPath(user));
    } catch (problem) {
      setError(problem.message);
      setOpening('');
    }
  }

  return (
    <AuthLayout back={<a className="text-link inline-flex items-center gap-2 mb-4" href={MAIN_SITE}><ArrowLeft size={17} aria-hidden="true" /> Back to PrepEdge</a>} title="Try PrepEdge" subtitle="No sign-up. Everyone and everything you’ll see is made up.">
      <div className="role-options demo-roles">
        {DEMO_ROLES.map(({ role, name, detail, open: note }) => (
          <button key={role} type="button" disabled={!!opening} onClick={() => open(role)}>
            <span><b>{name}</b><small>{detail}</small><small className="demo-note">{note}</small></span>
            {opening === role ? <LoaderCircle size={19} className="animate-spin" aria-label="Opening" /> : <ArrowRight size={19} aria-hidden="true" />}
          </button>
        ))}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="form-switch">Please don’t type personal details here. Want to keep your progress? <a className="text-link" href={MAIN_SITE + '/signup'}>Create a free account</a></p>
    </AuthLayout>
  );
}
