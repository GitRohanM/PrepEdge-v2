import { useState } from 'react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { initials } from '@/lib/hiring';
import { Collection, Confirm, dateLabel, Modal, Tag } from './shared';

export function Person({ user, subtitle }) {
  return <div className="adm-person">
    <span aria-hidden="true">{initials(user.name)}</span>
    <div><strong>{user.name}</strong><small>{subtitle || user.email}</small></div>
  </div>;
}

function AccountPanel({ user, self, approvals, save, busy, close }) {
  const [choice, setChoice] = useState(null);
  const reviewer = user.accountType === 'interviewer';
  const approved = user.isApprovedInterviewer;
  const details = [
    ['Account', user.accountType], ['Joined', dateLabel(user.createdAt)], ['Last sign-in', dateLabel(user.lastLogin, true)],
    ['Email', user.isVerified ? 'Verified' : 'Unverified'],
    ['Company', user.companyName || user.currentCompany], ['City', user.city],
    ...(reviewer ? [['Expertise', user.expertise], ['Experience', user.yearsOfExperience],
      ['About', user.interviewerBio], ['LinkedIn', user.linkedin], ['Approval', approved ? 'Approved' : 'Pending']] : []),
  ];
  const actions = [
    ...(reviewer && user.isActive && (approved || user.isVerified) ? [['isApprovedInterviewer', approved ? 'Withdraw approval' : 'Approve interviewer',
      approved ? 'The interviewer will return to the review queue.' : 'This profile will show as an approved coach.']] : []),
    ['isAdmin', user.isAdmin ? 'Revoke admin access' : 'Grant admin access',
      user.isAdmin ? 'This account will lose admin access.' : 'This account will be able to manage other accounts and moderate content.'],
    ['isActive', user.isActive ? 'Suspend account' : 'Reactivate account',
      user.isActive ? 'This blocks access and clears the saved refresh token.' : 'The user will be able to sign in again.'],
  ];
  return <>
    <Person user={user} />
    {choice ? <Confirm action={choice[1]} busy={busy} danger={!!user[choice[0]]} onCancel={() => setChoice(null)}
      onConfirm={() => save({ userId: user._id, [choice[0]]: !user[choice[0]] }, 'Account updated for ' + user.name + '.')}>
      {choice[1]} for <strong>{user.email}</strong>? {choice[2]}
    </Confirm> : <>
      <dl className="adm-facts">
        {details.filter(([, value]) => value).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
      </dl>
      {self ? <p>Another administrator must change your access.</p> :
        <div className="adm-actions">
          {approvals && <button className="outline-button" onClick={close}>Review later</button>}
          {actions.filter(([field]) => !approvals || field === 'isApprovedInterviewer').map(action => <button key={action[0]} className={action[0] === 'isApprovedInterviewer' && !approved ? 'ink-button small' : 'outline-button'}
            onClick={() => setChoice(action)}>{action[1]}</button>)}
        </div>}
    </>}
  </>;
}

export function Accounts({ approvals = false, admins = false }) {
  const me = useWorkspaceUser();
  return <Collection endpoint="users" title={approvals ? 'Interviewer approvals' : 'Users'}
    description={approvals ? 'Review active interviewers awaiting approval, oldest first.' : 'Manage accounts, access and interviewer approvals.'}
    search="Search name or email" initial={approvals ? { status: 'pending' } : { role: admins ? 'admin' : '' }}
    filters={approvals ? [] : [
      ['role', 'Account type', [['', 'All roles'], ['student', 'Students'], ['interviewer', 'Interviewers'], ['company', 'Companies'], ['admin', 'Admins']]],
      ['status', 'Account status', [['', 'All statuses'], ['active', 'Active'], ['suspended', 'Suspended']]],
    ]}
    columns={approvals ? ['Interviewer', 'Expertise', 'Company', 'Joined', 'Review'] : ['Account', 'Role', 'Status', 'Joined', 'Access']}
    empty={approvals ? 'No pending interviewers found' : 'No matching accounts'}
    render={(u, onSaved) => [
      <Person key="name" user={u} />,
      approvals ? u.expertise || 'Not provided' : <div key="role" className="adm-roles">{u.accountType}{u.isAdmin && <Tag>Admin</Tag>}</div>,
      approvals ? u.currentCompany || '—' : <Tag key="status" tone={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Active' : 'Suspended'}</Tag>,
      dateLabel(u.createdAt),
      <Modal key="access" title={approvals ? 'Review interviewer' : 'Manage account'} trigger={approvals ? 'Review' : 'Manage'}
        label={(approvals ? 'Review ' : 'Manage ') + u.name} endpoint="users" method="PUT" onSaved={onSaved}>
        {props => <AccountPanel {...props} user={u} self={u._id === me._id} approvals={approvals} />}
      </Modal>,
    ]} />;
}
