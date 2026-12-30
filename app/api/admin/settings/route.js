import { adminRoute, ok } from '@/lib/admin/server';
import { DEMO } from '@/lib/demo/mode';
import { mailConfigured } from '@/lib/email/email';
import { serviceHealth } from '@/lib/site/service-health';

// Authentication already required a successful database read. For external
// providers only report configuration presence, never values or inferred uptime.
export const GET = adminRoute(async () => {
  const present = (...keys) => keys.every(key => Boolean(process.env[key]?.trim()));
  const google = present('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET');
  return ok({
    health: await serviceHealth(),
    integrations: [
      { name: 'MongoDB', state: 'Connected' },
      ...[
        ['AI interviews', present('GROQ_API_KEY')],
        ['Live words', present('DEEPGRAM_API_KEY')],
        ['Account email', mailConfigured()],
        ['Google sign-in', google && present('NEXTAUTH_SECRET')],
        ['GitHub sign-in', present('GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'NEXTAUTH_SECRET')],
        ['Google Calendar', google && present('GOOGLE_CALENDAR_REFRESH_TOKEN')],
        ['Image uploads', present('CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET')],
        ['Razorpay payments', present('RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET')],
      ].map(([name, configured]) => ({ name, state: configured ? 'Configured' : DEMO ? 'Off in the demo' : 'Missing configuration' })),
    ],
  });
});
