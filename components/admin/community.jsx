import { topicName } from '@/lib/wording';
import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { resourceTypes } from '@/lib/learning/resources';
import { Collection, Confirm, dateLabel, Modal, number, Tag } from './shared';

const nameOf = person => person?.name || 'Former member';

export function Resources() {
  return <Collection endpoint="resources" title="Resources" description="Links shared by students. They stay hidden until you approve them."
    search="Search resources" empty="No resources here" initial={{ status: 'pending' }}
    filters={[['status', 'Resource status', [['pending', 'Waiting for approval'], ['approved', 'Approved']]]]}
    columns={['Resource', 'Topic', 'Shared by', 'Date', 'Review']}
    render={(item, onSaved) => [
      <div key="title"><strong>{item.title}</strong><small>{resourceTypes[item.type] || 'Link'}</small></div>,
      topicName(item.category), nameOf(item.addedBy), dateLabel(item.createdAt),
      <Modal key="review" title={item.title} trigger="Review" label={'Review ' + item.title} endpoint="resources" method="PUT" onSaved={onSaved}>
        {({ save, busy }) => <>
          <p><a className="adm-link" href={item.url} target="_blank" rel="noreferrer">{item.url} <ExternalLink size={16} aria-hidden="true" /></a></p>
          {item.description && <p className="adm-description">{item.description}</p>}
          <p>{[topicName(item.category), ...(item.tags || [])].join(', ')}</p>
          <div className="adm-actions">
            {item.isApproved ? <button type="button" className="ink-button small" data-danger disabled={busy} onClick={() => save({ resourceId: item._id, action: 'remove' }, 'Resource removed.')}>Remove for everyone</button> : <>
              <button type="button" className="ink-button small" disabled={busy} onClick={() => save({ resourceId: item._id, action: 'approve' }, 'Resource approved. Students can see it now.')}>Approve</button>
              <button type="button" className="outline-button" disabled={busy} onClick={() => save({ resourceId: item._id, action: 'reject' }, 'Resource rejected and deleted.')}>Reject and delete</button>
            </>}
          </div>
        </>}
      </Modal>,
    ]} />;
}

function PostPanel({ post, save, busy }) {
  const [removing, setRemoving] = useState(null); // 'post' or a reply
  if (removing) {
    const reply = removing !== 'post' && removing;
    return <Confirm action={reply ? 'Remove reply' : 'Remove post'} busy={busy} danger onCancel={() => setRemoving(null)}
      onConfirm={() => save({ postId: post._id, replyId: reply ? reply._id : undefined }, reply ? 'Reply removed.' : 'Post removed.')}>
      {reply ? `Remove the reply by ${nameOf(reply.author)}?` : 'Remove this post and all its replies?'} You can’t undo this.
    </Confirm>;
  }
  return <>
    <p><strong>{nameOf(post.author)}</strong>, {dateLabel(post.createdAt, true)}</p>
    <p className="adm-description">{post.body}</p>
    <button type="button" className="ink-button small" data-danger onClick={() => setRemoving('post')}>Remove post</button>
    {post.replies?.length > 0 && <ul className="adm-replies" aria-label="Replies">{post.replies.map(reply => <li key={reply._id}>
      <div><strong>{nameOf(reply.author)}</strong><p className="adm-description">{reply.body}</p></div>
      <button type="button" className="outline-button" aria-label={'Remove reply by ' + nameOf(reply.author)} onClick={() => setRemoving(reply)}>Remove</button>
    </li>)}</ul>}
  </>;
}

export function Community() {
  return <Collection endpoint="community" listKey="posts" title="Community" description="Read posts and replies, and remove anything that shouldn’t be there."
    search="Search posts and replies" empty="No posts found"
    columns={['Post', 'Author', 'Topic', 'Replies', 'Review']}
    render={(post, onSaved) => [
      <div key="title"><strong>{post.title}</strong><small>{dateLabel(post.createdAt)}</small></div>,
      nameOf(post.author), <Tag key="topic">{topicName(post.category)}</Tag>, number(post.replies?.length || 0),
      <Modal key="review" title={post.title} trigger="Review" label={'Review ' + post.title} endpoint="community" method="DELETE" onSaved={onSaved}>
        {props => <PostPanel {...props} post={post} />}
      </Modal>,
    ]} />;
}
