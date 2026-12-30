import { BOOKING_ZONE } from '@/lib/bookings/booking-time';

const day = 86400000;
const offset = 330 * 60000;
export const percentage = (value, total) => total ? Math.round(value / total * 100) : null;

export function chartRange(length, now = Date.now()) {
  const end = (Math.floor((now + offset) / day) + 1) * day - offset;
  const start = end - length * day;
  return {
    start: new Date(start), end: new Date(end),
    dates: Array.from({ length }, (_, i) => new Date(start + i * day + offset).toISOString().slice(0, 10)),
  };
}

export function dateGroup(field) {
  return { $dateToString: { date: '$' + field, format: '%Y-%m-%d', timezone: BOOKING_ZONE } };
}

export function chartRows(dates, registrations, interviews) {
  const index = rows => new Map(rows.map(row => [row._id, row.count]));
  const users = index(registrations);
  const completed = index(interviews);
  return dates.map(date => ({ date, users: users.get(date) ?? 0, interviews: completed.get(date) ?? 0 }));
}
