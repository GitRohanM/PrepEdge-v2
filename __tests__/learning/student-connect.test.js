import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import CommunityPage from '@/app/dashboard/community/page';
import JobBoardPage from '@/app/dashboard/jobs/page';
import ResourcesPage from '@/app/dashboard/resources/page';

const json = data => ({ json: async () => data });
const page = (key, items, extra) => ({ success: true, [key]: items, pagination: { total: items.length, hasMore: false, ...extra } });
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const sent = method => fetch.mock.calls.filter(([, options]) => options?.method === method).map(([, options]) => JSON.parse(options.body));

function serve(handler) {
  fetch.mockReset();
  fetch.mockImplementation(async (url, options = {}) => json(handler(new URL(url, 'http://test'), options.method || 'GET')));
}

describe('jobs', () => {
  const job = { _id: 'j1', title: 'Data analyst', companyName: 'Test team', type: 'Full-time', createdAt: new Date().toISOString(), isActive: true };

  test('shows only what the company posted', async () => {
    serve(url => url.pathname === '/api/jobs' ? page('jobs', [job]) : { success: true, applications: [], mockScore: null });
    render(<JobBoardPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'View job details' }));
    expect(screen.getByText('Salary not listed')).toBeVisible();
    expect(screen.getByText('No job description provided')).toBeInTheDocument();
    expect(screen.getByText(/PrepEdge listing expires/)).toBeInTheDocument();
  });

  test('a score is private unless chosen, and a failed application keeps the note', async () => {
    let fail = true;
    serve((url, method) => {
      if (url.pathname === '/api/jobs') return page('jobs', [job]);
      if (method === 'GET') return { success: true, applications: [], mockScore: 72, scoredRounds: 3 };
      return fail ? { success: false, message: 'This job is no longer active' } : { success: true, application: { _id: 'a1', status: 'applied', mockScore: null, createdAt: new Date().toISOString() } };
    });
    render(<JobBoardPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Apply for Data analyst' }));
    type(/Cover note/, 'Hello');
    expect(screen.getByRole('checkbox', { name: /practice average, 72%.*From 3 interviews scored by AI/ })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Send application' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer active');
    expect(screen.getByLabelText(/Cover note/)).toHaveValue('Hello');
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Send application' }));
    await waitFor(() => expect(screen.getByText('Applied')).toHaveFocus());
    expect(sent('POST')[1]).toEqual({ jobId: 'j1', message: 'Hello', shareScore: false });
    expect(screen.getByRole('button', { name: 'Your applications (1)' })).toBeVisible();
  });

  test('a changed average is shown before anything is shared, and the note stays', async () => {
    const changed = { success: false, code: 'SCORE_CHANGED', message: 'Your practice average is now 65%. Check the new number, then choose again.', mockScore: 65, scoredRounds: 4 };
    serve((url, method) => url.pathname === '/api/jobs' ? page('jobs', [job]) : method === 'GET' ? { success: true, applications: [{ _id: 'a9', status: 'applied', mockScore: null, createdAt: new Date().toISOString(), job: { ...job, _id: 'j9', title: 'Tester' } }], mockScore: 90, scoredRounds: 3 } : changed);
    render(<JobBoardPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Apply for Data analyst' }));
    type(/Cover note/, 'Hello');
    fireEvent.click(screen.getByRole('checkbox', { name: /practice average, 90%/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Send application' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('now 65%');
    expect(screen.getByRole('checkbox', { name: /practice average, 65%.*From 4 interviews/ })).not.toBeChecked();
    expect(screen.getByLabelText(/Cover note/)).toHaveValue('Hello');
    expect(sent('POST')).toEqual([{ jobId: 'j1', message: 'Hello', shareScore: true, shownScore: 90 }]);

    changed.mockScore = 58;
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Your applications (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Share 65%' }));
    expect(await screen.findByRole('button', { name: 'Share 58%' })).toBeVisible();
    expect(sent('PUT')).toEqual([{ appId: 'a9', shareScore: true, shownScore: 65 }]);
  });

  test('a removed job stays listed, and an old shared score can still be hidden', async () => {
    serve((url, method) => {
      if (url.pathname === '/api/jobs') return page('jobs', []);
      if (method === 'PUT') return { success: true, mockScore: null };
      return { success: true, mockScore: 72, applications: [
        { _id: 'a1', job: null, status: 'reviewed', mockScore: null, removedJob: { title: 'Data analyst', companyName: 'Test team' } },
        { _id: 'a2', job: null, status: 'applied', mockScore: 64 }, // removed before details were erased
      ] };
    });
    render(<JobBoardPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Your applications (2)' }));
    expect(screen.getByRole('heading', { name: 'Data analyst' })).toBeVisible();
    expect(screen.getByText(/the details you sent were erased/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Stop sharing' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /sharing|Share/ })).toBeNull());
    expect(sent('PUT')).toEqual([{ appId: 'a2', shareScore: false }]);
  });

  test('searches every job on the server and loads further pages without repeats', async () => {
    serve(url => {
      if (url.pathname !== '/api/jobs') return { success: true, applications: [] };
      if (url.searchParams.get('search') === 'c++') return page('jobs', []);
      return url.searchParams.get('page') === '2' ? page('jobs', [job, { ...job, _id: 'j2', title: 'Tester' }]) : page('jobs', [job], { hasMore: true });
    });
    render(<JobBoardPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Show more jobs' }));
    await screen.findByRole('heading', { name: 'Tester' });
    expect(screen.getAllByRole('heading', { name: 'Data analyst' })).toHaveLength(1);
    type('Search', 'c++');
    expect(await screen.findByText('No matching jobs')).toBeVisible();
  });

  test('sharing a score can be stopped for one application', async () => {
    serve((url, method) => url.pathname === '/api/jobs' ? page('jobs', []) : method === 'PUT' ? { success: true, mockScore: null }
      : { success: true, mockScore: 80, applications: [{ _id: 'a1', status: 'rejected', mockScore: 72, createdAt: new Date().toISOString(), job }] });
    render(<JobBoardPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Your applications (1)' }));
    const steps = screen.getByRole('list', { name: 'Where your application is' });
    expect([...steps.children].map(step => step.textContent)).toEqual(['Applied', 'Not selected']);
    expect(steps.lastChild).toHaveAttribute('aria-current', 'step');
    fireEvent.click(screen.getByRole('button', { name: 'Stop sharing' }));
    expect(await screen.findByRole('button', { name: 'Share 80%' })).toBeVisible();
    expect(sent('PUT')).toEqual([{ appId: 'a1', shareScore: false }]);
  });
});

describe('resources', () => {
  const item = { _id: 'r1', title: 'Sorting guide', url: 'https://example.com', type: 'article', category: 'Frontend', isApproved: true };

  test('a shared link is marked as waiting, and no rating is invented', async () => {
    serve((url, method) => method === 'POST' ? { success: true, message: 'Thanks for sharing.', resource: { ...item, _id: 'r2', title: 'My notes', isApproved: false } } : page('resources', [item]));
    render(<ResourcesPage />);
    expect(await screen.findByRole('link', { name: /Sorting guide/ })).toHaveAttribute('href', 'https://example.com');
    expect(screen.queryByText(/4\.8/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Share a resource' }));
    type('Title', 'My notes');
    type('Link', 'https://example.com/notes');
    type(/Tags/, 'arrays, , free');
    fireEvent.click(screen.getByRole('button', { name: 'Send for review' }));
    expect(await screen.findByText('Thanks for sharing.')).toBeVisible();
    expect(screen.getByText(/Waiting for approval/)).toBeVisible();
    expect(sent('POST')[0]).toMatchObject({ title: 'My notes', type: 'article', tags: ['arrays', 'free'] });
  });

  test('a failed list can be retried', async () => {
    let tries = 0;
    serve(() => ++tries === 1 ? { success: false } : page('resources', []));
    render(<ResourcesPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No resources yet')).toBeVisible();
  });
});

describe('community', () => {
  const post = { _id: 'p1', title: 'How do I start?', body: 'Any tips for a first interview?', category: 'Questions', upvotes: 2, voted: false, createdAt: new Date(Date.now() - 7200000).toISOString(), author: { name: 'Asha' }, replies: [{ _id: 'x', body: 'Practise aloud.', author: { name: 'Meera', accountType: 'interviewer' }, createdAt: new Date().toISOString() }] };

  test('shows who replied, records a vote and keeps a reply that failed to send', async () => {
    serve((url, method) => method === 'PUT' ? { success: true, upvotes: 3, voted: true } : method === 'POST' ? { success: false, message: 'Try later.' } : page('posts', [post]));
    render(<CommunityPage />);
    const card = within(await screen.findByRole('article', { name: 'How do I start?' }));
    expect(card.getByText('2 hours ago')).toBeVisible();
    fireEvent.click(card.getByRole('button', { name: 'Helpful, 2' }));
    expect(await card.findByRole('button', { name: 'Helpful, 3' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(card.getByRole('button', { name: 'Read and see 1 reply' }));
    expect(card.getByText('Meera')).toBeVisible();
    fireEvent.change(card.getByLabelText('Your reply'), { target: { value: 'Thanks' } });
    fireEvent.click(card.getByRole('button', { name: 'Send reply' }));
    expect(await card.findByRole('alert')).toHaveTextContent('Try later.');
    expect(card.getByLabelText('Your reply')).toHaveValue('Thanks');
  });

  test('a vote counts at once, and goes back when it could not be saved', async () => {
    serve((url, method) => method === 'PUT' ? { success: false, message: 'Try later.' } : page('posts', [post]));
    render(<CommunityPage />);
    const card = within(await screen.findByRole('article', { name: 'How do I start?' }));
    fireEvent.click(card.getByRole('button', { name: 'Helpful, 2' }));
    expect(card.getByRole('button', { name: 'Helpful, 3' })).toHaveAttribute('aria-pressed', 'true');
    expect(await card.findByRole('alert')).toHaveTextContent('Try later.');
    expect(card.getByRole('button', { name: 'Helpful, 2' })).toHaveAttribute('aria-pressed', 'false');
    expect(card.getByRole('button', { name: 'Read and see 1 reply' })).toBeVisible();
  });

  test('has no sample people or numbers, and a new post appears', async () => {
    serve((url, method) => method === 'POST' ? { success: true, post: { ...post, title: 'New question', replies: [] } } : page('posts', []));
    render(<CommunityPage />);
    expect(await screen.findByText('No posts yet')).toBeVisible();
    expect(screen.queryByText(/leaderboard|members|active now/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Write a post' }));
    type('Title', 'New question');
    type('Your post', 'What should I revise?');
    fireEvent.click(screen.getByRole('button', { name: 'Publish post' }));
    expect(await screen.findByRole('heading', { name: 'New question' })).toBeVisible();
  });
});
