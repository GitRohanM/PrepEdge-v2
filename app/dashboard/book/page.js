'use client';

import Link from 'next/link';
import { DemoNote } from '@/components/demo/DemoNote';
import { MainSiteLink } from '@/components/ui/main-site-link';
import { DEMO, problemClass } from '@/lib/demo/mode';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Calendar, Star, UserCheck } from 'lucide-react';
import { useSessionCheckout } from '@/components/booking/use-session-checkout';
import { useWorkspaceUser } from '@/components/layout/DashboardShell';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorCard } from '@/components/ui/error-card';
import { SkeletonCard } from '@/components/ui/skeleton-card';
import { useWorkspaceList } from '@/components/ui/use-workspace-list';
import { formatBooking, formatDay, formatTime, sessionFits } from '@/lib/bookings/booking-time';
import { sessionPrice } from '@/lib/payments/plans';
import './booking.css';

const rupees = amount => '₹' + Number(amount).toLocaleString('en-IN');
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function Rating({ expert }) {
  if (!expert.ratingCount) return <span>New expert</span>;
  return <span><Star size={16} fill="currentColor" aria-hidden="true" /> {expert.rating.toFixed(1)} from {plural(expert.ratingCount, 'review')}</span>;
}

const about = expert => [expert.currentCompany, expert.expertise].filter(Boolean).join(', ');
// Saved as a range such as "4-6 years". Older accounts can hold a plain number.
const experience = ({ yearsOfExperience: years }) => years && <span>{/^\d+$/.test(years) ? plural(Number(years), 'year') : years} of experience</span>;

/** The price this student pays, with the usual price beside it when a discount applies. */
function Price({ price, limits }) {
  const pays = sessionPrice(price, limits);
  if (pays === price) return rupees(price);
  return <><s><span className="sr-only">Usual price </span>{rupees(price)}</s> <span className="sr-only">, you pay </span>{rupees(pays)}</>;
}

function Experts({ onChoose }) {
  const limits = useWorkspaceUser()?.planSummary?.limits;
  const { items, loading, failed, retry } = useWorkspaceList('/api/interviewers', 'interviewers');
  const [area, setArea] = useState('');
  const areas = [...new Set(items.map(expert => expert.expertise).filter(Boolean))].sort();
  const shown = area ? items.filter(expert => expert.expertise === area) : items;
  return (
    <div className="booking-page">
      <h1>Book an expert</h1>
      <p className="booking-lead">Practice one-on-one with someone who interviews for a living.</p>
      {loading ? <SkeletonCard label="Loading experts" />
        : failed ? <ErrorCard message="We couldn’t load the list of experts." onRetry={retry} />
        : !items.length ? <EmptyState icon={UserCheck} title="No experts are available yet" description="Please check again later." />
        : <>
          {areas.length > 1 && (
            <div className="areas" role="group" aria-label="Area of expertise">
              {['', ...areas].map(name => <button type="button" key={name} aria-pressed={area === name} onClick={() => setArea(name)}>{name || 'All'}</button>)}
            </div>
          )}
          <ul className="experts">
            {shown.map(expert => (
              <li key={expert._id}>
                <div>
                  <h2>{expert.name}</h2>
                  <p>{about(expert)}</p>
                  <p className="expert-facts"><Rating expert={expert} />{experience(expert)}</p>
                  {expert.interviewerBio && <p className="expert-bio">{expert.interviewerBio}</p>}
                </div>
                <div className="expert-action">
                  {expert.minPrice != null && <p>From <b><Price price={expert.minPrice} limits={limits} /></b></p>}
                  <button type="button" className={'ink-button small' + (expert.openSlotCount ? '' : ' outline-button')} aria-label={'See times with ' + expert.name} onClick={() => onChoose(expert)}>See times</button>
                  <small>{expert.openSlotCount ? plural(expert.openSlotCount, 'open time') : 'No open times now'}</small>
                </div>
              </li>
            ))}
          </ul>
        </>}
    </div>
  );
}

function Session({ expert, onBack, onSettled }) {
  const user = useWorkspaceUser();
  const limits = user?.planSummary?.limits;
  const { items: slots, loading, failed, retry } = useWorkspaceList('/api/slots?interviewer=' + expert._id, 'slots');
  const [service, setService] = useState(expert.services?.length === 1 ? expert.services[0] : null);
  const [slotId, setSlotId] = useState('');
  const [notes, setNotes] = useState('');
  const heading = useRef(null);
  const open = service ? slots.filter(item => sessionFits(item, service.duration)) : slots;
  // A chosen time stops counting if the student then picks a session that doesn't fit in it.
  const slot = open.find(item => item._id === slotId);
  const days = [...new Set(open.map(item => item.date))];
  const { pay, paying, notice, quote, clear } = useSessionCheckout({ user, onSettled: outcome => onSettled({ ...outcome, expert, service, slot }) });

  const price = service && (quote ?? sessionPrice(service.price, limits));
  const discount = service && quote === null ? service.price - price : 0;

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  // A time can be taken while it is on screen, so a refused order also refreshes the list.
  function reload() {
    clear();
    setSlotId('');
    retry();
  }

  return (
    <div className="booking-page">
      <button type="button" className="back-link" disabled={paying} onClick={onBack}><ArrowLeft size={18} aria-hidden="true" /> All experts</button>
      <div className="session-columns">
        <div>
          <h1 ref={heading} tabIndex={-1}>{expert.name}</h1>
          <p className="booking-lead">{about(expert)}</p>
          <p className="expert-facts"><Rating expert={expert} />{experience(expert)}{expert.city && <span>{expert.city}</span>}
            {expert.linkedin && <a href={/^https?:\/\//i.test(expert.linkedin) ? expert.linkedin : 'https://' + expert.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
          </p>
          {expert.interviewerBio && <p className="expert-about">{expert.interviewerBio}</p>}

          <fieldset className="session-types" disabled={paying}>
            <legend>Choose a session</legend>
            {!expert.services?.length && <p>No sessions are listed yet.</p>}
            {expert.services?.map(item => (
              <label key={item._id}>
                <input type="radio" name="service" checked={service?._id === item._id} onChange={() => { setService(item); clear(); }} />
                <span><b>{item.type}</b><strong><Price price={item.price} limits={limits} /></strong><small>{item.duration} minutes{item.description && '. ' + item.description}</small></span>
              </label>
            ))}
          </fieldset>

          <fieldset className="session-times" disabled={paying}>
            <legend>Choose a time <small>All times are in IST</small></legend>
            {loading ? <SkeletonCard label="Loading open times" />
              : failed ? <ErrorCard compact message="We couldn’t load the open times." onRetry={retry} />
              : slots.length > 0 && !days.length ? <EmptyState compact icon={Calendar} title={`No open times fit ${service.duration} minutes`} description="Try a shorter session, or another expert." />
              : !days.length ? <EmptyState compact icon={Calendar} title="No open times right now" description="Try another expert, or check again soon." />
              : days.map(day => (
                <div key={day}>
                  <p id={'day-' + day}>{formatDay(day)}</p>
                  <div role="group" aria-labelledby={'day-' + day}>
                    {open.filter(item => item.date === day).map(item => (
                      <label key={item._id}><input type="radio" name="slot" checked={slotId === item._id} onChange={() => setSlotId(item._id)} /><span>{formatTime(item.startTime)}</span></label>
                    ))}
                  </div>
                </div>
              ))}
          </fieldset>
        </div>

        <section className="session-summary" aria-labelledby="summary-title">
          <h2 id="summary-title">Your session</h2>
          <dl>
            <div><dt>Session</dt><dd>{service ? `${service.type}, ${service.duration} minutes` : 'Not chosen yet'}</dd></div>
            <div><dt>Time</dt><dd>{slot ? formatDay(slot.date) + ', ' + formatTime(slot.startTime) + ' IST' : 'Not chosen yet'}</dd></div>
            {discount > 0 && <div><dt>{user.planSummary.name} discount, {limits.expertSessionDiscountPct}%</dt><dd>−{rupees(discount)}</dd></div>}
            <div className="session-total"><dt>Total</dt><dd>{service ? rupees(price) : '—'}</dd></div>
          </dl>
          <label>What do you want to work on? <small>Optional</small>
            <textarea rows={3} maxLength={1000} value={notes} disabled={paying} onChange={event => setNotes(event.target.value)} />
          </label>
          <DemoNote>Booking is switched off in the demo.</DemoNote>
          {notice && <p className={problemClass(notice)} role="alert">{notice} <button type="button" onClick={reload}>Refresh times</button></p>}
          <button type="button" className="ink-button light-button" disabled={DEMO || !service || !slot || paying} onClick={() => pay({ service, slot, notes, expertName: expert.name, price })}>
            {paying ? 'Opening payment…' : service && slot ? 'Pay ' + rupees(price) : 'Choose a session and time'}
          </button>
          <p>You pay through Razorpay. {expert.name} then confirms or declines your request.</p>
        </section>
      </div>
    </div>
  );
}

const outcomes = {
  requested: ['Your session is requested.', 'What happens next', expert => `${expert} will confirm or decline. We’ll notify you either way, and the link to join will appear in My Bookings.`],
  refund: ['That time was just taken.', 'Your money', () => 'Your payment arrived, but another booking got there first. You are owed a full refund. Contact us if you don’t hear from us soon.'],
  unconfirmed: ['We’re checking your payment.', 'Please don’t pay again yet', () => 'If money left your account, your booking should appear in My Bookings within a few minutes. If it doesn’t, contact us and we’ll sort it out.'],
};

function Outcome({ result, onAgain }) {
  const { status, message, expert, service, slot } = result;
  const [title, subtitle, explain] = outcomes[status];
  const heading = useRef(null);
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section className="booking-outcome">
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p>{service.type} with {expert.name}, {formatBooking(slot).replace(' · ', ', ')} IST</p>
      <h2>{subtitle}</h2>
      {status === 'unconfirmed' && message && <p>{message}</p>}
      <p>{explain(expert.name)}</p>
      <div>
        <Link className="ink-button light-button" href="/dashboard/bookings">See my bookings</Link>
        {status === 'requested' ? <button type="button" className="ink-button plain-button" onClick={onAgain}>Book another</button>
          : <MainSiteLink className="ink-button plain-button" href="/contact?subject=Help%20with%20a%20session%20payment">Contact us</MainSiteLink>}
      </div>
    </section>
  );
}

export default function BookSessionPage() {
  const [expert, setExpert] = useState(null);
  const [result, setResult] = useState(null);

  function choose(next) {
    setResult(null);
    setExpert(next);
    window.scrollTo?.({ top: 0 });
  }

  if (result) return <Outcome result={result} onAgain={() => choose(null)} />;
  if (expert) return <Session expert={expert} onBack={() => choose(null)} onSettled={setResult} />;
  return <Experts onChoose={choose} />;
}
