import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import BillingPage from '@/app/dashboard/billing/page';
import ProfilePage from '@/app/dashboard/profile/page';
import NotificationsPage from '@/app/dashboard/notifications/page';
import { NotificationBell } from '@/components/ui/notification-bell';
import { planSummaryFor } from '@/lib/payments/plans';

const mockUser = { name: 'Asha', email: 'asha@example.com', phone: '9', role: 'Full Stack Developer', skills: 'React' };
jest.mock('@/components/account/account-settings', () => ({ AccountSettings: () => null })); // tested in account-settings.test.js
jest.mock('@/components/layout/DashboardShell', () => ({ useWorkspaceUser: () => mockUser }));

let mockSearch = '';
jest.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(mockSearch) }));

const json = data => ({ json: async () => data });
const sent = method => fetch.mock.calls.filter(([, options]) => options?.method === method).map(([url, options]) => [url, JSON.parse(options.body)]);

describe('billing', () => {
  let checkout, history, plan;
  const usage = { interviews: { used: 3, limit: 5, period: 'month' }, resumeAnalyses: { used: 9, limit: null, period: 'month' }, coachMessages: { used: 1, limit: 10, period: 'day' } };
  const later = new Date(Date.now() + 10 * 864e5).toISOString();
  function server({ verify = { success: true, name: 'Pro' }, order = { success: true, keyId: 'key', planName: 'Pro', order: { id: 'order_1', amount: 49900, currency: 'INR' } } } = {}) {
    fetch.mockReset();
    fetch.mockImplementation(async url => {
      if (url === '/api/subscriptions/me') return json({ success: true, plan: planSummaryFor(plan), usage, history });
      if (url === '/api/subscriptions/order') return json(order);
      if (url === '/api/subscriptions/verify') { if (verify instanceof Error) throw verify; return json(verify); }
      return json({ success: true, user: mockUser });
    });
  }
  beforeEach(() => {
    checkout = undefined;
    history = [];
    plan = {};
    window.scrollTo = jest.fn();
    window.Razorpay = class { constructor(options) { checkout = { options, open: jest.fn(), events: {} }; } on(name, run) { checkout.events[name] = run; } open() { checkout.open(); } };
  });
  afterEach(() => { delete window.Razorpay; });
  const complete = () => act(async () => { await checkout.options.handler({ razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' }); });

  test('sends only the plan and cycle, opens one checkout and shows the new plan', async () => {
    server();
    const updated = jest.fn();
    window.addEventListener('prepedge:user-updated', updated);
    render(<BillingPage />);
    expect(await screen.findByText('3 of 5 used this month')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /1 year/ }));
    const pay = screen.getByRole('button', { name: 'Pay ₹4,788 for Pro' });
    act(() => { pay.click(); pay.click(); });
    await waitFor(() => expect(checkout?.open).toHaveBeenCalledTimes(1));
    plan = { plan: 'pro', planExpiresAt: later };
    await complete();
    expect(await screen.findByText('Payment received. Your Pro plan is active.')).toBeVisible();
    expect(screen.getByRole('heading', { level: 2, name: 'Pro' })).toBeVisible();
    expect(updated).toHaveBeenCalled();
    expect(sent('POST')).toEqual([
      ['/api/subscriptions/order', { plan: 'pro', billingCycle: 'annual' }],
      ['/api/subscriptions/verify', { razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' }],
    ]);
    window.removeEventListener('prepedge:user-updated', updated);
  });

  test.each([[{ success: false, message: 'The plan is not active yet.' }, /not active yet/], [new Error('offline'), /couldn’t reach PrepEdge/]])(
    'an unconfirmed payment blocks a second one until it is found %#', async (verify, message) => {
      server({ verify });
      render(<BillingPage />);
      fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹499 for Pro' }));
      await waitFor(() => expect(checkout?.open).toHaveBeenCalled());
      await complete();
      expect(screen.getByRole('alert')).toHaveTextContent(message);
      for (const button of screen.getAllByRole('button', { name: /^Pay ₹/ })) expect(button).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Check again' })).toBeEnabled());
      history = [{ razorpayOrderId: 'order_1', plan: 'pro', billingCycle: 'monthly', amount: 499, status: 'active', createdAt: later }];
      fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
      expect(await screen.findByText(/Your Pro plan is active/)).toBeVisible();
      expect(screen.getByRole('button', { name: 'Pay ₹499 for Pro' })).toBeEnabled();
    });

  test('warns before a switch that would lose paid time, but not before a renewal', async () => {
    plan = { plan: 'pro', planExpiresAt: later };
    server();
    render(<BillingPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹999 for Elite' }));
    const dialog = within(screen.getByRole('alertdialog'));
    expect(dialog.getByText(/not carried over/)).toBeVisible();
    expect(sent('POST')).toEqual([]);
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(sent('POST')).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Pay ₹499 for Pro' }));
    await waitFor(() => expect(sent('POST')).toEqual([['/api/subscriptions/order', { plan: 'pro', billingCycle: 'monthly' }]]));
  });

  test('a payment window that fails or stalls can be tried again without a refresh', async () => {
    const Checkout = window.Razorpay;
    delete window.Razorpay;
    const scripts = () => document.querySelectorAll('script[src*="checkout.razorpay.com"]');
    server();
    render(<BillingPage />);
    const pay = await screen.findByRole('button', { name: 'Pay ₹499 for Pro' });

    fireEvent.click(pay);
    fireEvent.error(scripts()[0]);
    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t open the payment window');
    expect(scripts()).toHaveLength(0);

    jest.useFakeTimers();
    fireEvent.click(pay);
    expect(pay).toHaveTextContent('Opening payment…');
    await act(async () => { jest.advanceTimersByTime(20000); });
    jest.useRealTimers();
    expect(screen.getByRole('alert')).toHaveTextContent('couldn’t open the payment window');
    expect(pay).toBeEnabled();

    fireEvent.click(pay);
    expect(scripts()).toHaveLength(1);
    expect(sent('POST')).toEqual([]); // nothing is ordered until the window can open
    window.Razorpay = Checkout;
    fireEvent.load(scripts()[0]);
    await waitFor(() => expect(checkout?.open).toHaveBeenCalledTimes(1));
    scripts()[0].remove();
  });

  test('the yearly choice from the pricing page is kept', async () => {
    mockSearch = 'cycle=annual';
    server();
    render(<BillingPage />);
    expect(await screen.findByRole('button', { name: 'Pay ₹4,788 for Pro' })).toBeVisible();
    mockSearch = '';
  });

  test('a refused order and a closed checkout both leave paying possible', async () => {
    server({ order: { success: false, message: 'Payment provider is not configured.' } });
    render(<BillingPage />);
    const pay = await screen.findByRole('button', { name: 'Pay ₹499 for Pro' });
    fireEvent.click(pay);
    expect(await screen.findByRole('alert')).toHaveTextContent('not configured');
    server();
    fireEvent.click(pay);
    await waitFor(() => expect(checkout?.open).toHaveBeenCalled());
    act(() => checkout.options.modal.ondismiss());
    expect(screen.getByRole('alert')).toHaveTextContent('You closed the payment window');
    expect(pay).toBeEnabled();
  });
});

describe('profile', () => {
  test('unset choices stay unset, and a failed save keeps the changes', async () => {
    fetch.mockReset();
    fetch.mockResolvedValueOnce(json({ success: false, message: 'Failed to update profile' }));
    render(<ProfilePage />);
    expect(screen.getByLabelText('Graduation year')).toHaveValue('');
    const save = screen.getByRole('button', { name: 'Save profile' });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Pune' } });
    fireEvent.click(save);
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to update profile');
    expect(screen.getByLabelText('City')).toHaveValue('Pune');
    fetch.mockResolvedValueOnce(json({ success: true, user: { ...mockUser, city: 'Pune' } }));
    fireEvent.click(save);
    expect(await screen.findByText('Profile saved.')).toBeVisible();
    expect(save).toBeDisabled();
    const body = sent('PUT')[0][1];
    expect(body).toMatchObject({ city: 'Pune', graduationYear: '', skills: 'React' });
    expect(body).not.toHaveProperty('email');
  });
});

describe('notifications', () => {
  test.each(['page', 'bell'])('the %s can mark an unread item on an unloaded page as read', async source => {
    let notes = Array.from({ length: 21 }, (_, id) => ({ _id: String(id), title: 'Notice ' + id, message: 'News', isRead: id !== 20 }));
    fetch.mockReset();
    fetch.mockImplementation(async (url, options = {}) => {
      if (options.method === 'PUT') {
        expect(JSON.parse(options.body)).toEqual({ markAllRead: true });
        notes = notes.map(note => ({ ...note, isRead: true }));
      }
      if (options.method === 'DELETE') notes = notes.filter(note => note._id !== JSON.parse(options.body).notificationId);
      const unreadCount = notes.filter(note => !note.isRead).length;
      if (options.method) return json({ success: true, unreadCount });
      const params = new URL(url, 'http://test').searchParams;
      const size = Number(params.get('limit')) || 20;
      const start = (Number(params.get('page') || 1) - 1) * size + Number(params.get('shift'));
      return json({ success: true, unreadCount, notifications: notes.slice(start, start + size), pagination: { hasMore: start + size < notes.length } });
    });
    render(<><NotificationBell /><NotificationsPage /></>);
    const bell = await screen.findByRole('button', { name: 'Notifications, 1 unread' });
    const mark = await screen.findByRole('button', { name: 'Mark all as read' });
    fireEvent.click(screen.getByRole('button', { name: 'Delete: Notice 0' }));
    await waitFor(() => expect(screen.queryByText('Notice 0')).toBeNull());
    expect(mark).toBeVisible();
    if (source === 'bell') {
      fireEvent.click(bell);
      fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    } else fireEvent.click(mark);
    await waitFor(() => expect(bell).toHaveAccessibleName('Notifications'));
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).toBeNull();
    if (source === 'bell') fireEvent.click(bell);
    fireEvent.click(screen.getByRole('button', { name: 'Show older' }));
    expect(await screen.findByText('Notice 20')).toBeVisible();
    expect(screen.getAllByRole('button', { name: /^Delete: Notice/ })).toHaveLength(20);
    expect(screen.queryByRole('button', { name: /^Mark as read/ })).toBeNull();
    expect(fetch.mock.calls.some(([url]) => url.includes('page=2&shift=-1'))).toBe(true);
  });

  test('a change shows only after the server agrees, and tells the bell', async () => {
    const changed = jest.fn();
    window.addEventListener('prepedge:notifications-changed', changed);
    let ok = false;
    fetch.mockReset();
    fetch.mockImplementation(async (url, options = {}) => json(options.method ? { success: ok, message: 'Try later.' }
      : { success: true, notifications: [{ _id: 'n1', title: 'Session confirmed', message: 'See you soon.', actionUrl: '/dashboard/bookings', isRead: false, createdAt: new Date().toISOString() }] }));
    render(<NotificationsPage />);
    expect(await screen.findByRole('link', { name: 'Session confirmed' })).toHaveAttribute('href', '/dashboard/bookings');
    fireEvent.click(screen.getByRole('button', { name: 'Mark as read: Session confirmed' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Try later.');
    expect(screen.getByRole('button', { name: /^Mark as read/ })).toBeVisible();
    ok = true;
    fireEvent.click(screen.getByRole('button', { name: /^Mark as read/ }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Mark/ })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Delete: Session confirmed' }));
    expect(await screen.findByText('Nothing new')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Notifications' })).toHaveFocus();
    expect(changed).toHaveBeenCalledTimes(2);
    window.removeEventListener('prepedge:notifications-changed', changed);
  });

  test('reading them in the bell also updates the page', async () => {
    const note = { _id: 'n1', title: 'Session confirmed', message: 'See you soon.', isRead: false, createdAt: new Date().toISOString() };
    fetch.mockReset();
    fetch.mockImplementation(async (url, options = {}) => json({ success: true, notifications: [note], unreadCount: options.method ? 0 : 1 }));
    render(<><NotificationBell /><NotificationsPage /></>);
    expect(await screen.findByRole('button', { name: 'Mark as read: Session confirmed' })).toBeVisible();
    fireEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Mark as read/ })).toBeNull());
  });
});
