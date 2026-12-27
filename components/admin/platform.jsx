import Link from 'next/link';
import { CheckCircle2, CircleAlert } from 'lucide-react';
import { AccountSettings } from '@/components/account/account-settings';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { Person } from './accounts';
import { Collection, dateLabel, Heading, Tag, useAdminData } from './shared';

const areas = {
  users: 'Accounts', questions: 'Questions', jobs: 'Jobs', resources: 'Resources', community: 'Community',
};

export function EventLabel({ event }) {
  return <div><strong>{event.action}</strong><small>{event.target}</small></div>;
}

export function Activity() {
  return <Collection endpoint="activity" listKey="events" title="Activity log"
    description="Every change made by an admin. Times are in IST."
    search="Search activity" empty="No recorded actions found"
    filters={[[ 'area', 'Activity area', [['', 'All areas'], ...Object.entries(areas)] ]]}
    columns={['Change', 'Administrator', 'When']}
    render={e => [<EventLabel key="event" event={e} />, e.actor, dateLabel(e.createdAt, true)]} />;
}

export function Settings() {
  const user = useWorkspaceUser();
  const state = useAdminData('/api/admin/settings');
  return <>
    <Heading title="Settings" description="Connected services and admin access." state={state} />
    <div className="adm-columns">
      <div className="adm-stack">
        <section>
          <h2>Working right now</h2>
          <p className="adm-sub">Counted from real use. The API key and the models are also checked every hour.</p>
          {state.pending || <ul className="adm-integrations">
            {state.data.health.map(({ id, name, problem, okAt, failedAt }) => <li key={id}>
              <div><strong>{name}</strong><small>{problem || (okAt ? 'Last used ' + dateLabel(okAt, true) : failedAt ? 'Last problem ' + dateLabel(failedAt, true) : id === 'pages' ? 'No crash so far' : 'Not used yet')}</small></div>
              <Tag tone={problem ? 'amber' : 'green'}>{problem ? <CircleAlert size={14} /> : <CheckCircle2 size={14} />}{problem ? 'Problem' : 'OK'}</Tag>
            </li>)}
          </ul>}
        </section>
        <section>
          <h2>Services</h2>
          <p className="adm-sub">This checks that the keys are present, not that the service is working.</p>
          {state.pending || <ul className="adm-integrations">
            {state.data.integrations.map(({ name, state }) => {
              const missing = state === 'Missing configuration', off = state === 'Off in the demo';
              return <li key={name} className="adm-between"><strong>{name}</strong>
                <Tag tone={off ? '' : missing ? 'amber' : 'green'}>{off ? null : missing ? <CircleAlert size={14} /> : <CheckCircle2 size={14} />}{state}</Tag>
              </li>;
            })}
          </ul>}
        </section>
      </div>
      <div className="adm-stack">
        <section>
          <h2>Your account</h2>
          <Person user={user} />
        </section>
        <section>
          <h2>Admin access</h2>
          <p className="adm-sub">Give or remove access from Users. Only another admin can change yours.</p>
          <Link className="adm-link" href="/admin?tab=users&role=admin">View admins</Link>
        </section>
      </div>
    </div>
    <AccountSettings />
  </>;
}
