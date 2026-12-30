/**
 * lib/bookings/calendar.js
 * Google Calendar integration — creates events with Google Meet links
 * for confirmed PrepEdge bookings.
 *
 * Auth strategy: OAuth2 with a refresh token stored in env vars.
 * (No service-account needed — we act on behalf of the admin account
 *  which is invited to every event as organiser.)
 *
 * Required .env vars:
 *   GOOGLE_CLIENT_ID          — from Google Cloud Console OAuth2 client
 *   GOOGLE_CLIENT_SECRET      — same client
 *   GOOGLE_CALENDAR_REFRESH_TOKEN — refresh token from OAuth2 consent flow
 *   GOOGLE_CALENDAR_ID        — usually 'primary' or the admin email
 */

import { auth as google, calendar as googleCalendar } from '@googleapis/calendar';
import { logError, logInfo } from '@/lib/logger';

function getOAuth2Client() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALENDAR_REFRESH_TOKEN } = process.env;

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_CALENDAR_REFRESH_TOKEN) {
    return null; // Calendar not configured — graceful skip
  }

  const oauth2 = new google.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    'https://developers.google.com/oauthplayground' // redirect URI used when generating refresh token
  );

  oauth2.setCredentials({ refresh_token: GOOGLE_CALENDAR_REFRESH_TOKEN });
  return oauth2;
}

/**
 * Creates a Google Calendar event with a Google Meet link.
 *
 * @param {object} opts
 * @param {string} opts.title           — event title
 * @param {string} opts.description     — event description
 * @param {string} opts.date            — 'YYYY-MM-DD'
 * @param {string} opts.startTime       — 'HH:MM' (24h, IST)
 * @param {number} opts.durationMinutes — default 60
 * @param {string} opts.studentEmail
 * @param {string} opts.interviewerEmail
 * @param {string} opts.studentName
 * @param {string} opts.interviewerName
 * @returns {Promise<{ meetLink: string, eventId: string } | null>}
 */
export async function createBookingCalendarEvent({
  title,
  description,
  date,
  startTime,
  durationMinutes = 60,
  studentEmail,
  interviewerEmail,
  studentName,
  interviewerName,
}) {
  const auth = getOAuth2Client();
  if (!auth) {
    logInfo('calendar.skipped', { reason: 'GOOGLE_CALENDAR_REFRESH_TOKEN not configured' });
    return null;
  }

  try {
    const calendar = googleCalendar({ version: 'v3', auth });

    // Build ISO datetime strings in IST (UTC+5:30)
    const [year, month, day]    = date.split('-').map(Number);
    const [hour, minute]        = startTime.split(':').map(Number);

    // IST offset = +5:30 = 330 minutes
    const startIST  = new Date(Date.UTC(year, month - 1, day, hour - 5, minute - 30));
    const endIST    = new Date(startIST.getTime() + durationMinutes * 60 * 1000);

    const toISO = d => d.toISOString();

    const event = {
      summary:     title || 'PrepEdge Mock Interview Session',
      description: description || 'Scheduled via PrepEdge',
      start: { dateTime: toISO(startIST), timeZone: 'Asia/Kolkata' },
      end:   { dateTime: toISO(endIST),   timeZone: 'Asia/Kolkata' },
      attendees: [
        { email: studentEmail,     displayName: studentName,     responseStatus: 'accepted' },
        { email: interviewerEmail, displayName: interviewerName, responseStatus: 'accepted' },
      ],
      conferenceData: {
        createRequest: {
          requestId:             `prepedge-${Date.now()}`,
          conferenceSolutionKey: { type: 'hangoutsMeet' },
        },
      },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'email', minutes: 60 },
          { method: 'popup', minutes: 15 },
        ],
      },
      guestsCanModifyEvent: false,
      guestsCanSeeOtherGuests: true,
    };

    const response = await calendar.events.insert({
      calendarId:              process.env.GOOGLE_CALENDAR_ID || 'primary',
      resource:                event,
      conferenceDataVersion:   1,
      sendUpdates:             'all', // sends email invites to attendees
    });

    const meetLink = response.data?.conferenceData?.entryPoints?.find(
      e => e.entryPointType === 'video'
    )?.uri || response.data?.hangoutLink || '';

    logInfo('calendar.event_created', { eventId: response.data.id, meetLink });
    return { meetLink, eventId: response.data.id };

  } catch (err) {
    logError('calendar.event_creation_failed', { message: err.message });
    return null; // non-fatal — booking still succeeds without a meet link
  }
}
