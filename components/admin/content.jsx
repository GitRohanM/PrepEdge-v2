import { Plus } from 'lucide-react';
import { listingAge, listingState } from '@/lib/hiring';
import { Collection, Confirm, Modal, Tag, number } from './shared';

const roles = ['Frontend Developer', 'Backend Engineer', 'Full Stack Developer', 'Data Scientist',
  'ML Engineer', 'DevOps Engineer', 'Android Developer', 'System Design'];
const levels = ['Easy', 'Medium', 'Hard'];
const categories = ['Technical', 'Behavioural'];

function QuestionEditor({ question: q, onSaved }) {
  const title = q ? 'Edit question' : 'Add question';
  return <Modal title={title} primary={!q} trigger={q ? 'Edit' : <><Plus size={16} />Add question</>}
    label={q ? 'Edit ' + q.text : title} endpoint="questions" method={q ? 'PUT' : 'POST'} onSaved={onSaved}>
    {({ save, busy }) => <form className="adm-form" onSubmit={event => {
      event.preventDefault();
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      fields.keyConcepts = fields.keyConcepts.split(',').map(s => s.trim()).filter(Boolean);
      save({ ...fields, questionId: q?._id, updatedAt: q?.updatedAt }, q ? 'Question updated.' : 'Question added.');
    }}>
      <label>Question<textarea name="text" rows={3} required maxLength={5000} defaultValue={q?.text} /></label>
      <label>Role<input name="role" required maxLength={120} list="adm-role-options" defaultValue={q?.role || roles[0]} /></label>
      <datalist id="adm-role-options">{roles.map(r => <option key={r} value={r} />)}</datalist>
      <div className="adm-form-row">
        <label>Category<select name="category" defaultValue={q?.category || categories[0]}>
          {[...new Set([...categories, q?.category].filter(Boolean))].map(c => <option key={c}>{c}</option>)}
        </select></label>
        <label>Difficulty<select name="difficulty" defaultValue={q?.difficulty || 'Medium'}>
          {levels.map(level => <option key={level}>{level}</option>)}
        </select></label>
      </div>
      <label>Key concepts, separated by commas<input name="keyConcepts" defaultValue={q?.keyConcepts?.join(', ')} /></label>
      <label>Sample answer (optional)<textarea name="sampleAnswer" rows={3} defaultValue={q?.sampleAnswer} /></label>
      <button className="ink-button small" disabled={busy}>{busy ? 'Saving…' : q ? 'Save changes' : 'Create question'}</button>
    </form>}
  </Modal>;
}

export function Questions() {
  return <Collection endpoint="questions" title="Question bank" description="Questions used in mock interviews. Behavioural rounds never ask the AI, so check that yours ask about something the student did."
    action={onSaved => <QuestionEditor onSaved={onSaved} />}
    search="Search question bank" empty="No matching questions"
    initial={{ status: 'active' }} filters={[
      ['difficulty', 'Difficulty filter', [['', 'All levels'], ...levels.map(level => [level, level])]],
      ['status', 'Question status', [['active', 'Active'], ['archived', 'Removed']]],
    ]} columns={['Question', 'Role', 'Difficulty', 'Actions']}
    render={(q, onSaved) => [
      <div key="text"><strong>{q.text}</strong><small>{[q.category, ...(q.keyConcepts || [])].filter(Boolean).join(' · ')}</small></div>,
      q.role,
      <Tag key="level" tone={{ Easy: 'green', Medium: 'amber', Hard: 'red' }[q.difficulty]}>{q.difficulty}</Tag>,
      q.isActive ? <div key="buttons" className="adm-actions">
        <QuestionEditor question={q} onSaved={onSaved} />
        <Modal title="Remove question?" trigger="Remove" label={'Remove ' + q.text} endpoint="questions" method="DELETE" onSaved={onSaved}>
          {({ save, busy, close }) => <Confirm action="Remove question" busy={busy} onCancel={close} danger
            onConfirm={() => save({ questionId: q._id }, 'Question removed.')}>
            “{q.text}” will be excluded from future practice sessions. Past interviews will stay intact.
          </Confirm>}
        </Modal>
      </div> : 'Removed',
    ]} />;
}

export function Jobs() {
  return <Collection endpoint="jobs" title="Jobs" description="Published jobs from every company. Drafts stay private."
    search="Search jobs or companies" empty="No matching listings"
    filters={[[ 'status', 'Listing status', [['', 'All listings'], ['active', 'Active'], ['closed', 'Closed']] ]]}
    columns={['Job', 'Company', 'Status', 'Applicants', 'Details']}
    render={(job, onSaved) => {
      const active = listingState(job) === 'Active';
      return [
        <div key="title"><strong>{job.title}</strong><small>{listingAge(job)}</small></div>, job.companyName,
        <Tag key="state" tone={active ? 'green' : 'neutral'}>{listingState(job)}</Tag>, number(job.applicants),
        <Modal key="review" title={job.title} label={'Review ' + job.title} trigger="Review" endpoint="jobs" method="PATCH" onSaved={onSaved}>
          {({ save, close, busy }) => <>
            <p><strong>{job.companyName}</strong> · {[job.type, job.location, job.salary].filter(Boolean).join(' · ')}</p>
            <p className="adm-description">{job.description || 'No description supplied.'}</p>
            {job.skills && <p>{job.skills}</p>}
            {active && <Confirm action="Close listing" busy={busy} onCancel={close} danger
              onConfirm={() => save({ id: job._id, action: 'close' }, 'Listing closed.')}>
              Closing removes this role from the job board. The company keeps existing applications.
            </Confirm>}
          </>}
        </Modal>,
      ];
    }} />;
}
