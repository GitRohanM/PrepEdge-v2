import { dateKey, startOfSession } from './booking-time';

const minute = 60000;
const day = minute * 1440;

export function setupSteps(user, services, slots) {
  return [
    { done: !!user.interviewerBio?.trim(), label: 'Add your bio and expertise', href: '/interviewer/profile' },
    { done: !!services.length, label: 'Set up services and pricing', href: '/interviewer/services' },
    { done: !!slots.length, label: 'Publish availability', href: '/interviewer/slots' },
    { done: !!user.isApprovedInterviewer, label: 'Get admin approval' },
  ];
}

export function sessionCountdown(start, now) {
  const minutes = Math.ceil((start - now) / minute);
  if (minutes <= 0) return 'Session in progress';
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const remaining = days ? hours % 24 : minutes % 60;
  const parts = [
    days ? days + 'd' : hours ? hours + 'h' : '',
    remaining ? remaining + (days ? 'h' : 'm') : '',
  ];
  return 'Next session in ' + parts.filter(Boolean).join(' ');
}

export function interviewerAgenda(bookings, slots, now) {
  const scheduled = bookings.filter(b => b.status === 'confirmed')
    .map(b => ({ ...b, starts: startOfSession(b) }))
    .filter(b => b.starts >= now || b.starts + Number(b.service?.duration) * minute > now)
    .sort((a, b) => a.starts - b.starts);
  const open = slots.filter(s => !s.isBooked && startOfSession(s) > now)
    .sort((a, b) => startOfSession(a) - startOfSession(b));
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = dateKey(now + index * day);
    return { date, sessions: scheduled.filter(b => dateKey(b.starts) === date) };
  });
  return { next: scheduled[0], open, week };
}

/** Groups bookings by what the expert has to do. Unknown times stay visible as current. */
export function bookingGroups(bookings, now) {
  const rows = bookings.map(booking => {
    const starts = startOfSession(booking);
    return { booking, starts, started: starts <= now, ended: starts + (Number(booking.service?.duration) || 60) * minute <= now };
  }).sort((a, b) => (a.starts || 0) - (b.starts || 0));
  return {
    requests: rows.filter(row => row.booking.status === 'paid' && !row.started),
    upcoming: rows.filter(row => row.booking.status === 'confirmed' && !row.ended),
    toFinish: rows.filter(row => (row.booking.status === 'confirmed' && row.ended) || (row.booking.status === 'paid' && row.started)),
    earlier: rows.filter(row => !['paid', 'confirmed'].includes(row.booking.status)).reverse(),
  };
}

/** Only finished sessions count toward the rating, the same as on the public list. */
export function ratingOf(bookings) {
  const rated = bookings.filter(booking => booking.status === 'completed' && booking.rating > 0);
  return { count: rated.length, average: rated.length ? rated.reduce((sum, booking) => sum + booking.rating, 0) / rated.length : null };
}

export function meetingUrl(link) {
  try {
    const url = new URL(link);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}
