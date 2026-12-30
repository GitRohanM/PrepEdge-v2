import { mailConfigured, sendApplicationStatusEmail, sendContactEmail, sendNewBookingEmail, sendPasswordResetEmail, sendVerificationEmail } from '@/lib/email/email';
import nodemailer from 'nodemailer';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

const original = process.env;
beforeEach(() => {
  process.env = { ...original, RESEND_API_KEY: 'test', EMAIL_FROM: 'PrepEdge <hello@example.org>',
    EMAIL_USER: 'private@example.com', EMAIL_PASS: 'test', NEXT_PUBLIC_BASE_URL: 'http://localhost:3000' };
  jest.clearAllMocks();
});
afterEach(() => { process.env = original; });

test('account mail uses the configured sender and includes the same link in text and HTML', async () => {
  fetch.mockResolvedValue({ ok: true });
  await sendVerificationEmail('Student', 'recipient@example.org', 'example');
  await sendPasswordResetEmail('Student', 'recipient@example.org', 'example');
  for (const [, options] of fetch.mock.calls) {
    const message = JSON.parse(options.body);
    expect(message.from).toBe(process.env.EMAIL_FROM);
    expect(message.to).toEqual(['recipient@example.org']);
    expect(message.html).not.toContain('logo-active.png');
    expect(message.html).toContain(message.text.split(' ').pop());
    expect(options.body).not.toContain(process.env.EMAIL_USER);
  }
});

test('Resend rejection never triggers the Gmail sender', async () => {
  fetch.mockResolvedValueOnce({ ok: false, status: 403 });
  await expect(sendVerificationEmail('Student', 'recipient@example.org', 'example')).rejects.toThrow();
  expect(nodemailer.createTransport).not.toHaveBeenCalled();
});

test('a private contact inbox alone cannot enable outgoing mail', () => {
  process.env.CONTACT_EMAIL = process.env.EMAIL_USER;
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_USER;
  delete process.env.EMAIL_PASS;
  expect(mailConfigured()).toBe(false);
});

test('Gmail sends as PrepEdge using only the dedicated authenticated address', async () => {
  process.env.RESEND_API_KEY = '';
  process.env.CONTACT_EMAIL = 'private@example.org';
  process.env.EMAIL_USER = 'dedicated@example.org';
  const sendMail = jest.fn().mockResolvedValue({});
  nodemailer.createTransport.mockReturnValue({ sendMail });
  await sendVerificationEmail('Student', 'recipient@example.org', 'example');
  expect(fetch).not.toHaveBeenCalled();
  expect(nodemailer.createTransport).toHaveBeenCalledWith({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });
  expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
    from: { name: 'PrepEdge', address: process.env.EMAIL_USER },
    to: 'recipient@example.org',
    text: expect.stringContaining('24 hours'),
  }));
  expect(sendMail.mock.calls[0][0]).not.toHaveProperty('attachments');
  expect(JSON.stringify(sendMail.mock.calls)).not.toContain(process.env.CONTACT_EMAIL);
});
test('reset email needs no pictures or attachments and keeps account details safe and readable', async () => {
  fetch.mockResolvedValue({ ok: true });
  await sendPasswordResetEmail('<Student>', 'recipient@example.org', 'a+b&c');
  const { html, text, attachments } = JSON.parse(fetch.mock.calls[0][1].body);
  expect(html).toContain('Hi &lt;Student&gt;,');
  expect(attachments).toBeUndefined();
  expect(html).not.toContain('cid:');
  expect(html).not.toContain('<img');
  for (const body of [html, text]) {
    expect(body).toContain('1 hour');
    expect(body).toContain('/reset-password?token=a%2Bb%26c');
  }
});

const sent = () => JSON.parse(fetch.mock.calls.at(-1)[1].body);

test.each([['hired', /Congratulations/], ['rejected', /not to go further/], ['shortlisted', /shortlisted you/], ['unknown', /updated your application/]])(
  'a job update explains "%s" in words, and a line break cannot reach the subject', async (status, words) => {
    fetch.mockResolvedValue({ ok: true });
    await sendApplicationStatusEmail('Asha', 'recipient@example.org', { jobTitle: 'Tester\r\nBcc: x@example.org', company: 'Orbit <b>', status });
    const { subject, html, text } = sent();
    expect(subject).toBe('Your application for Tester Bcc: x@example.org at Orbit <b>');
    expect(html).toMatch(words);
    expect(html).toContain('Orbit &lt;b&gt;');
    expect(text).toContain('http://localhost:3000/dashboard/jobs');
  });

test('a contact message can be answered directly, and its content stays plain text', async () => {
  fetch.mockResolvedValue({ ok: true });
  await sendContactEmail('inbox@example.org', { name: 'Asha', email: 'asha@example.org', type: 'Bug', subject: 'A & B', message: 'First line\n<script>x</script>' });
  const message = sent();
  expect(message).toMatchObject({ to: ['inbox@example.org'], reply_to: 'asha@example.org', subject: '[PrepEdge Bug] A & B' });
  expect(message.html).toContain('&lt;script&gt;');
  expect(message.html).not.toContain('<script>');
  expect(message.text).toContain('First line');
  await sendNewBookingEmail('Meera', 'recipient@example.org', { student: 'Asha', service: 'Mock interview', slot: 'Fri' });
  expect(sent()).not.toHaveProperty('reply_to');
});

test('a message from somebody with priority support stands out in the inbox', async () => {
  fetch.mockResolvedValue({ ok: true });
  const message = { name: 'Asha', email: 'asha@example.org', type: 'Bug Report', subject: 'Help', message: 'It does not load.' };
  await sendContactEmail('inbox@example.org', message, { email: 'asha.account@example.org', plan: 'Elite', priority: true });
  await sendContactEmail('inbox@example.org', message, { email: 'asha.account@example.org', plan: 'Pro', priority: false });
  await sendContactEmail('inbox@example.org', message);
  const sent = fetch.mock.calls.map(([, { body }]) => JSON.parse(body));
  expect(sent.map(({ subject }) => subject)).toEqual(['Priority: [PrepEdge Bug Report] Help', '[PrepEdge Bug Report] Help', '[PrepEdge Bug Report] Help']);
  expect(sent[0].text).toContain('asha.account@example.org, Elite plan');
  expect(sent[2].text).not.toContain('plan');
});
