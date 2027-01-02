import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import BookSessionPage from '@/app/dashboard/book/page';
import BookingsPage from '@/app/dashboard/bookings/page';

jest.mock('@/components/layout/DashboardShell', () => ({ useWorkspaceUser: () => mockUser }));
let mockUser;
const elite = { planSummary: { name: 'Elite', limits: { expertSessionDiscountPct: 20 } } };

const json = data => ({ json: async () => data });
const services = [{ _id: 'service', type: 'Mock interview', duration: 60, price: 1500 }, { _id: 'other', type: 'Resume review', duration: 30, price: 500 }];
const expert = { _id: 'expert', name: 'Meera', expertise: 'System Design', services, openSlotCount: 1, minPrice: 500, rating: null, ratingCount: 0 };
const slot = { _id: 'slot', date: '2035-05-01', startTime: '10:00', endTime: '11:00' };

describe('booking an expert', () => {
  let posts, checkout;
  function server({ order = { success: true, keyId: 'key', order: { id: 'order_1', amount: 150000 }, holdSeconds: 600, amount: 1500 }, create = { success: true }, slots = () => ({ success: true, slots: [slot] }), experts = () => ({ success: true, interviewers: [expert] }) } = {}) {
    posts = [];
    fetch.mockReset();
    fetch.mockImplementation(async (url, options = {}) => {
      if (options.method === 'POST') posts.push([url, JSON.parse(options.body)]);
      if (url === '/api/interviewers') return json(experts());
      if (url.startsWith('/api/slots')) return json(slots());
      if (url === '/api/razorpay/order') return json(order);
      if (create instanceof Error) throw create;
      return json(create);
    });
  }
  beforeEach(() => {
    checkout = undefined;
    mockUser = { name: 'Asha', email: 'asha@example.com', phone: '9' };
    window.scrollTo = jest.fn();
    window.Razorpay = class { constructor(options) { checkout = { options, open: jest.fn(), events: {} }; } on(name, run) { checkout.events[name] = run; } open() { checkout.open(); } };
  });
  afterEach(() => { delete window.Razorpay; });

  async function choose(label = 'Pay ₹1,500') {
    render(<BookSessionPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'See times with Meera' }));
    fireEvent.click(screen.getByRole('radio', { name: /Mock interview/ }));
    fireEvent.click(await screen.findByRole('radio', { name: '10:00 AM' }));
    return screen.getByRole('button', { name: label });
  }
  const paid = () => act(async () => { checkout.options.handler({ razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' }); });

  test('sends only the chosen session, opens one checkout and shows the request', async () => {
    server();
    const pay = await choose();
    fireEvent.change(screen.getByLabelText(/What do you want to work on/), { target: { value: 'Caching' } });
    act(() => { pay.click(); pay.click(); });
    await waitFor(() => expect(checkout?.open).toHaveBeenCalledTimes(1));
    expect(checkout.options).toMatchObject({ order_id: 'order_1', amount: 150000, timeout: 600 });
    await paid();
    expect(await screen.findByRole('heading', { name: 'Your session is requested.' })).toHaveFocus();
    expect(posts).toEqual([
      ['/api/razorpay/order', { serviceId: 'service', slotId: 'slot', studentNotes: 'Caching' }],
      ['/api/bookings/create', { razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1', razorpaySignature: 'sig' }],
    ]);
  });

  test.each([
    ['a lost slot', { success: false, code: 'REFUND_DUE', message: 'A refund is due.' }, 'That time was just taken.', /owed a full refund/],
    ['a server problem', { success: false, message: 'We could not finish the booking yet.' }, 'We’re checking your payment.', /could not finish the booking yet/],
    ['a lost connection', new Error('offline'), 'We’re checking your payment.', /couldn’t reach PrepEdge/],
  ])('after paying, %s stays on screen without another pay button', async (name, create, title, detail) => {
    server({ create });
    fireEvent.click(await choose());
    await waitFor(() => expect(checkout?.open).toHaveBeenCalled());
    await paid();
    expect(await screen.findByRole('heading', { name: title })).toBeVisible();
    expect(screen.getByText(detail)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Pay/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', expect.stringContaining('/contact?subject='));
  });

  const reply = amount => ({ success: true, keyId: 'key', order: { id: 'order_1', amount: amount * 100 }, holdSeconds: 600, amount });

  test('Elite members see the discount before paying it', async () => {
    mockUser = { ...mockUser, ...elite };
    server({ order: reply(1200) });
    const pay = await choose('Pay ₹1,200');
    expect(screen.getByText('Elite discount, 20%').nextSibling).toHaveTextContent('−₹300');
    fireEvent.click(pay);
    await waitFor(() => expect(checkout?.open).toHaveBeenCalled());
  });

  test('a price that changed is never charged without showing it first', async () => {
    mockUser = { ...mockUser, ...elite }; // the plan has ended, but this page doesn't know yet
    server({ order: reply(1500) });
    fireEvent.click(await choose('Pay ₹1,200'));
    expect(await screen.findByRole('alert')).toHaveTextContent('The price has changed');
    expect(checkout).toBeUndefined();
    expect(screen.queryByText(/Elite discount/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pay ₹1,500' }));
    await waitFor(() => expect(checkout?.open).toHaveBeenCalledTimes(1));
  });

  test('closing checkout books nothing and lets the student continue', async () => {
    server();
    const pay = await choose();
    fireEvent.click(pay);
    await waitFor(() => expect(checkout?.open).toHaveBeenCalled());
    act(() => checkout.options.modal.ondismiss());
    expect(screen.getByRole('alert')).toHaveTextContent('reserved for you for up to 10 minutes');
    expect(pay).toBeEnabled();
    expect(posts).toHaveLength(1);
  });

  test('a time taken by someone else can be refreshed', async () => {
    let open = [slot];
    server({ order: { success: false, message: 'Selected slot is no longer available' }, slots: () => ({ success: true, slots: open }) });
    fireEvent.click(await choose());
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer available');
    open = [];
    fireEvent.click(screen.getByRole('button', { name: 'Refresh times' }));
    expect(await screen.findByText('No open times right now')).toBeVisible();
    expect(screen.getByRole('radio', { name: /Mock interview/ })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Choose a session and time' })).toBeDisabled();
  });

  test('only times long enough for the chosen session can be booked', async () => {
    const short = { _id: 'short', date: '2035-05-02', startTime: '15:00', endTime: '15:30' };
    let open = [slot, short];
    server({ slots: () => ({ success: true, slots: open }) });
    const { unmount } = render(<BookSessionPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'See times with Meera' }));
    fireEvent.click(screen.getByRole('radio', { name: /Resume review/ }));
    fireEvent.click(await screen.findByRole('radio', { name: '3:00 PM' }));
    expect(screen.getByRole('button', { name: 'Pay ₹500' })).toBeEnabled();
    fireEvent.click(screen.getByRole('radio', { name: /Mock interview/ }));
    expect(screen.queryByRole('radio', { name: '3:00 PM' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose a session and time' })).toBeDisabled();
    unmount();
    open = [short];
    render(<BookSessionPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'See times with Meera' }));
    fireEvent.click(screen.getByRole('radio', { name: /Mock interview/ }));
    expect(await screen.findByText('No open times fit 60 minutes')).toBeVisible();
  });

  test('a failed list offers retry, and ratings are never invented', async () => {
    let tries = 0;
    server({ experts: () => ++tries === 1 ? { success: false } : { success: true, interviewers: [{ ...expert, yearsOfExperience: '4-6 years' }, { ...expert, _id: '2', name: 'Ravi', rating: 4.5, ratingCount: 2, yearsOfExperience: '1' }] } });
    render(<BookSessionPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('New expert')).toBeVisible();
    expect(screen.getByText('4.5 from 2 reviews')).toBeVisible();
    expect(screen.getByText('4-6 years of experience')).toBeVisible();
    expect(screen.getByText('1 year of experience')).toBeVisible();
  });
});

describe('my bookings', () => {
  const booking = (id, status, extra) => ({ _id: id, status, date: '2035-05-01', startTime: '10:00', service: { type: 'Session ' + id, duration: 60 }, interviewer: { name: 'Meera' }, ...extra });
  const past = { date: '2020-01-01' };
  const row = name => within(screen.getByRole('heading', { name: new RegExp('^Session ' + name + ' ') }).closest('li'));

  async function show(bookings, rate = { success: true }) {
    fetch.mockReset();
    fetch.mockImplementation(async url => json(url === '/api/bookings/rate' ? rate : {
      success: true, bookings: bookings.filter(b => ['paid', 'confirmed'].includes(b.status) === url.includes('view=open')),
    }));
    render(<BookingsPage />);
    await screen.findAllByRole('heading', { level: 3 });
  }

  test.each([['09:59:59', 'Waiting for confirmation'], ['10:00:00', 'Never confirmed'], ['10:15:00', 'Never confirmed']])(
    'at %s IST only an accepted session stays joinable after its start', async (clock, label) => {
      const now = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2035-05-01T' + clock + '+05:30'));
      try {
        await show([booking('A', 'paid'), booking('B', 'confirmed', { meetingLink: 'https://meet.example/room' })]);
        expect(row('A').getByText(label)).toBeVisible();
        if (label === 'Never confirmed') {
          expect(row('A').getByText(/money back/)).toBeVisible();
          expect(within(screen.getByText('Earlier').closest('section')).getByText(label)).toBeVisible();
        }
        expect(row('B').getByRole('link', { name: 'Join session' })).toBeVisible();
      } finally { now.mockRestore(); }
    }
  );

  test('loading more open bookings leaves the history page in place', async () => {
    fetch.mockReset();
    fetch.mockImplementation(async url => {
      const open = url.includes('view=open');
      const first = url.includes('page=1');
      const id = (open ? 'Open' : 'Past') + (first ? '1' : '2');
      return json({ success: true, bookings: [booking(id, open ? 'paid' : 'completed', open ? {} : past)], pagination: { hasMore: first } });
    });
    render(<BookingsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Show more open bookings' }));
    await screen.findByText(/Session Open2/);
    expect(fetch.mock.calls.at(-1)[0]).toBe('/api/bookings/mine?view=open&page=2');
    fireEvent.click(screen.getByRole('button', { name: 'Show older sessions' }));
    await screen.findByText(/Session Past2/);
    expect(fetch.mock.calls.at(-1)[0]).toBe('/api/bookings/mine?view=closed&page=2');
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(4);
  });

  test('groups sessions by time and explains every status', async () => {
    await show([
      booking('A', 'paid'), booking('B', 'confirmed', { meetingLink: 'https://meet.google.com/abc' }), booking('C', 'confirmed', { ...past, meetingLink: 'https://meet.google.com/old' }),
      booking('D', 'paid', past), booking('E', 'refund_due'), booking('F', 'cancelled'), booking('G', 'confirmed', { date: '2035-04-01' }),
    ]);
    const next = within(screen.getByRole('heading', { name: 'Coming up' }).closest('section'));
    expect(next.getAllByRole('heading', { level: 3 }).map(item => item.textContent.slice(8, 9))).toEqual(['G', 'A', 'B']);
    expect(row('A').getByText('Waiting for confirmation')).toBeVisible();
    expect(row('B').getByRole('link', { name: 'Join session' })).toHaveAttribute('href', 'https://meet.google.com/abc');
    expect(row('C').queryByRole('link', { name: 'Join session' })).not.toBeInTheDocument();
    expect(row('D').getByText('Never confirmed')).toBeVisible();
    for (const id of ['D', 'E', 'F']) expect(row(id).getByRole('link', { name: 'Contact us' })).toBeVisible();
  });

  test('a rating must be chosen, and an error keeps the dialog open', async () => {
    await show([booking('A', 'completed', past)], { success: false, message: 'Try later.' });
    fireEvent.click(screen.getByRole('button', { name: 'Rate session' }));
    const save = screen.getByRole('button', { name: 'Save rating' });
    expect(save).toBeDisabled();
    const four = screen.getByRole('radio', { name: '4 stars, very good' });
    expect(screen.queryByText('Very good')).not.toBeInTheDocument();
    fireEvent.click(four);
    expect(screen.getByText('Very good')).toBeVisible();
    fireEvent.click(save);
    expect(await screen.findByRole('alert')).toHaveTextContent('Try later.');
    fetch.mockImplementation(async () => json({ success: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Save rating' }));
    expect(await screen.findByText('You gave 4 of 5')).toBeVisible();
    expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toEqual({ bookingId: 'A', rating: 4 });
  });
});
