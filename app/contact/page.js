'use client';

import Image from 'next/image';
import { useState, useEffect } from 'react';
import { Footer } from '@/components/landing/Footer';
import { Navbar } from '@/components/landing/Navbar';
import { MessageSquare, Bug, Sparkles, Users, Mail, Clock, Calendar, CheckCircle, ArrowRight } from 'lucide-react';

const TYPES = [
  {
    value: "General Inquiry",
    icon: <MessageSquare className="h-4 w-4" />,
  },
  {
    value: "Bug Report",
    icon: <Bug className="h-4 w-4" />,
  },
  {
    value: "Feature Request",
    icon: <Sparkles className="h-4 w-4" />,
  },
  {
    value: "Collaboration",
    icon: <Users className="h-4 w-4" />,
  },
];

function validateEmail(email) {
  return /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(email.trim());
}

const initial = { name: '', email: '', type: 'General Inquiry', subject: '', message: '' };

export default function ContactPage() {
  const [form, setForm] = useState(initial);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const type = params.get('type');
    setForm(prev => ({ ...prev, type: TYPES.some(t => t.value === type) ? type : prev.type, subject: params.get('subject') || '' }));
  }, []);

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (fieldErrors[k]) setFieldErrors((fe) => ({ ...fe, [k]: "" }));
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = "Name is required";
    if (!form.email.trim()) errs.email = "Email is required";
    else if (!validateEmail(form.email)) errs.email = "Enter a valid email";
    if (!form.message.trim()) errs.message = "Message is required";
    else if (form.message.trim().length < 10) errs.message = "Message must be at least 10 characters";
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) setSent(true);
      else setError(data.message || "Something went wrong. Please try again.");
    } catch {
      setError("Network error. Please try again.");
    }
    setSending(false);
  };


  return (
    <div className="room-theme">
      <Navbar />
      <main className="contact-page">
        <div className="contact-room">
          <Image src="/landing/room/seat.webp" width={1920} height={1080} alt="" unoptimized loading="eager" />
          <h1>Let’s talk.</h1>
          <p>Have a question, found a bug, or want to work together? Send a message to the PrepEdge team.</p>
          <ul>
            <li><Mail /> <a href="mailto:prepedge.app@gmail.com">prepedge.app@gmail.com</a></li>
            <li><Calendar /> Mon to Sat, 9 am to 6 pm IST</li>
            <li><Clock /> Replies within 24 hours</li>
          </ul>
        </div>
        {sent ? (
          <div className="contact-form" role="status">
            <CheckCircle className="text-brand mb-5" size={40} /><h2>Message sent</h2>
            <p>Thanks for reaching out. We’ll reply to {form.email}.</p>
            <button className="ink-button" onClick={() => { setForm(initial); setSent(false); }}>Send another message</button>
          </div>
        ) : (
          <form className="contact-form form-stack" onSubmit={handleSubmit}>
            <fieldset>
              <legend>What can we help with?</legend>
              <div className="inquiry-types">
                {TYPES.map(t => <button key={t.value} type="button" aria-pressed={form.type === t.value} onClick={() => set('type', t.value)}>{t.icon}{t.value}</button>)}
              </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <label>Name<input required name="name" autoComplete="name" minLength={2} maxLength={80} placeholder="Your name" value={form.name} onChange={e => set('name', e.target.value)} />
                {fieldErrors.name && <span role="alert">{fieldErrors.name}</span>}
              </label>
              <label>Email address<input required name="email" autoComplete="email" type="email" maxLength={160} placeholder="you@example.com" value={form.email} onChange={e => set('email', e.target.value)} />
                {fieldErrors.email && <span role="alert">{fieldErrors.email}</span>}
              </label>
            </div>
            <label>Subject (optional)<input name="subject" placeholder="What is this about?" maxLength={160} value={form.subject} onChange={e => set('subject', e.target.value)} /></label>
            <label>Message<textarea required name="message" minLength={10} maxLength={3000} rows={4} placeholder="Tell us a little more…" value={form.message} onChange={e => set('message', e.target.value)} />
              {fieldErrors.message && <span role="alert">{fieldErrors.message}</span>}
            </label>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button type="submit" className="ink-button" disabled={sending}>{sending ? 'Sending…' : 'Send message'} <ArrowRight size={18} /></button>
          </form>
        )}
      </main>
      <Footer />
    </div>
  );
}
