import { useState } from 'react';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { Collection, Confirm, dateLabel, Modal, Tag } from './shared';

export function Person({ user, subtitle }) {
  return <div className="adm-person">
    <div><strong>{user.name}</strong><small>{subtitle || user.email}</small></div>
  </div>;
}

function AccountPanel({ user, self, approvals, save, busy, close }) {
  const [choice, setChoice] = useState(null);
  const reviewer = user.accountType === 'interviewer';
  const company = user.accountType === 'company';
  const approved = user.isApprovedInterviewer;
  const details = [
    ['Account', user.accountType], ['Joined', dateLabel(user.createdAt)], ['Last sign-in', dateLabel(user.lastLogin, true)],
    ['Email', user.isVerified ? 'Verified' : 'Unverified'],
    ['Company', user.companyName || user.currentCompany], ['City', user.city],
    ...(reviewer ? [['Expertise', user.expertise], ['Experience', user.yearsOfExperience],
      ['About', user.interviewerBio], ['LinkedIn', user.linkedin], ['Approval', approved ? 'Approved' : 'Pending']] : []),
    ...(company ? [['Industry', user.industry], ['Size', user.companySize], ['Website', user.companyWebsite],
      ['About', user.companyDescription], ['Approval', user.isApprovedCompany ? 'Approved' : 'Pending']] : []),
  ];
  const actions = [
    ...(reviewer && user.isActive && (approved || user.isVerified) ? [['isApprovedInterviewer', approved ? 'Withdraw approval' : 'Approve interviewer',
      approved ? 'The interviewer will return to the review queue.' : 'Students will be able to find and book them.']] : []),
    ...(company && !user.isAdmin && user.isActive && (user.isApprovedCompany || user.isVerified) ? [['isApprovedCompany', user.isApprovedCompany ? 'Withdraw approval' : 'Approve company',
      user.isApprovedCompany ? 'Its open jobs will close, and it can’t publish new ones.' : 'It can publish jobs, and applicants will send it their name and email.']] : []),
    ['isAdmin', user.isAdmin ? 'Revoke admin access' : 'Grant admin access',
      user.isAdmin ? 'This account will lose admin access.' : 'This account will be able to manage other accounts and moderate content.'],
    ['isActive', user.isActive ? 'Suspend account' : 'Reactivate account',
      user.accountType === 'company'
        ? user.isActive ? 'This blocks access and closes all of the company’s open jobs.' : 'The company will be able to sign in again. Its closed jobs stay closed.'
        : user.isActive ? 'This blocks access.' : 'The user will be able to sign in again.'],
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
          {actions.filter(([field]) => !approvals || field.startsWith('isApproved')).map(action => <button key={action[0]} className={action[0].startsWith('isApproved') && !user[action[0]] ? 'ink-button small' : 'outline-button'}
            onClick={() => setChoice(action)}>{action[1]}</button>)}
        </div>}
    </>}
  </>;
}

export function Accounts({ approvals = false, admins = false }) {
  const me = useWorkspaceUser();
  return <Collection endpoint="users" title={approvals ? 'Approvals' : 'Users'}
    description={approvals ? 'Experts who want to be booked and companies that want to post jobs, longest wait first.' : 'Everyone with an account, and what they can do.'}
    search="Search name or email" initial={approvals ? { status: 'pending' } : { role: admins ? 'admin' : '' }}
    filters={approvals ? [] : [
      ['role', 'Account type', [['', 'All roles'], ['student', 'Students'], ['interviewer', 'Interviewers'], ['company', 'Companies'], ['admin', 'Admins']]],
      ['status', 'Account status', [['', 'All statuses'], ['active', 'Active'], ['suspended', 'Suspended']]],
    ]}
    columns={approvals ? ['Account', 'Type', 'About', 'Joined', 'Review'] : ['Account', 'Role', 'Status', 'Joined', 'Access']}
    empty={approvals ? 'Nobody is waiting for approval' : 'No matching accounts'}
    render={(u, onSaved) => [
      <Person key="name" user={u} />,
      approvals ? (u.accountType === 'company' ? 'Company' : 'Expert') : <div key="role" className="adm-roles">{u.accountType}{u.isAdmin && <Tag>Admin</Tag>}</div>,
      approvals ? (u.accountType === 'company' ? [u.companyName, u.industry] : [u.expertise, u.currentCompany]).filter(Boolean).join(', ') || 'Not provided' : <Tag key="status" tone={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Active' : 'Suspended'}</Tag>,
      dateLabel(u.createdAt),
      <Modal key="access" title={approvals ? 'Review account' : 'Manage account'} trigger={approvals ? 'Review' : 'Manage'}
        label={(approvals ? 'Review ' : 'Manage ') + u.name} endpoint="users" method="PUT" onSaved={onSaved}>
        {props => <AccountPanel {...props} user={u} self={u._id === me._id} approvals={approvals} />}
      </Modal>,
    ]} />;
}
