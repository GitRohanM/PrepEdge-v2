import Link from 'next/link';
import { ArrowUpRight, Briefcase, CheckCircle2, CircleAlert, FileQuestion, ShieldCheck, Users, Library } from 'lucide-react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { Person } from './accounts';
import { Collection, dateLabel, Heading, Tag, useAdminData } from './shared';

const areas = {
  users: ['Accounts', Users], questions: ['Questions', FileQuestion], jobs: ['Jobs', Briefcase], resources: ['Resources', Library],
};

export function EventLabel({ event }) {
  const Icon = areas[event.area]?.[1] || ShieldCheck;
  return <div className="adm-event">
    <span data-area={event.area}><Icon size={18} /></span>
    <div><strong>{event.action}</strong><small>{event.target}</small></div>
  </div>;
}

export function Activity() {
  return <Collection endpoint="activity" listKey="events" title="Activity log"
    description="Successful administrative changes recorded since activity logging began. Times are in IST."
    search="Search activity" empty="No recorded actions found"
    filters={[[ 'area', 'Activity area', [['', 'All areas'], ...Object.entries(areas).map(([key, [label]]) => [key, label])] ]]}
    columns={['Change', 'Administrator', 'When']}
    render={e => [<EventLabel key="event" event={e} />, e.actor, dateLabel(e.createdAt, true)]} />;
}

export function Settings() {
  const user = useWorkspaceUser();
  const state = useAdminData('/api/admin/settings');
  return <>
    <Heading title="Settings" description="Review admin access and service configuration." state={state} />
    <div className="adm-columns">
      <section className="card-base">
        <h2>Integrations</h2>
        <p className="adm-sub">MongoDB is connected. Other services show whether their settings are present. Refresh checks configuration without contacting providers.</p>
        {state.pending || <ul className="adm-integrations">
          {state.data.integrations.map(({ name, state }) => {
            const missing = state === 'Missing configuration';
            return <li key={name} className="adm-between"><strong>{name}</strong>
              <Tag tone={missing ? 'amber' : 'green'}>{missing ? <CircleAlert size={14} /> : <CheckCircle2 size={14} />}{state}</Tag>
            </li>;
          })}
        </ul>}
      </section>
      <div className="adm-stack">
        <section className="card-base">
          <h2>Your account</h2>
          <Person user={user} />
          <Tag><ShieldCheck size={15} />Administrator</Tag>
        </section>
        <section className="card-base">
          <h2>Admin access</h2>
          <p className="adm-sub">Review current administrators or use Manage in Users to grant access. Only another admin can change your permissions.</p>
          <Link className="adm-link" href="/admin?tab=users&role=admin">View admins <ArrowUpRight size={15} /></Link>
        </section>
      </div>
    </div>
  </>;
}
