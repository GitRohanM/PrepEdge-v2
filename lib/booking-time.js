// Session times are stored as YYYY-MM-DD and HH:MM in Indian Standard Time.
export const BOOKING_ZONE = 'Asia/Kolkata';
const dayName = new Intl.DateTimeFormat('en-GB', {
  timeZone: BOOKING_ZONE, weekday: 'short', day: 'numeric', month: 'short',
});
const monthName = new Intl.DateTimeFormat('en-GB', {
  timeZone: BOOKING_ZONE, month: 'long', year: 'numeric',
});
const isoDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: BOOKING_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});

export function dateKey(instant = Date.now()) {
  return isoDay.format(instant);
}

export function formatMonth(value) {
  const date = new Date(value);
  return value && Number.isFinite(+date) ? monthName.format(date) : '';
}

function validDate(day) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day))
    && new Date(day).toISOString().slice(0, 10) === day;
}

export function formatDay(day) {
  return validDate(day) ? dayName.format(new Date(day)).replace(' ', ', ') : 'Date unavailable';
}

const validTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function formatTime(value) {
  if (!validTime(value)) return 'Time unavailable';
  const [hour, minute] = value.split(':');
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
}

export function formatBooking(item) {
  const day = item.date || item.slot?.date;
  const time = item.startTime || item.slot?.startTime;
  return `${formatDay(day)} · ${formatTime(time)}`;
}

export function startOfSession(item) {
  const day = item.date || item.slot?.date;
  const time = item.startTime || item.slot?.startTime;
  if (!validDate(day) || !validTime(time)) return NaN;
  return Date.parse(`${day}T${time}:00+05:30`);
}

/** Whether a session of this many minutes ends before the expert's open time does. */
export function sessionFits(slot, duration) {
  const length = startOfSession({ date: slot.date, startTime: slot.endTime }) - startOfSession(slot);
  return length >= Number(duration) * 60000;
}
