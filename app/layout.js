import './globals.css';
import Providers from './providers';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';

export const metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: 'PrepEdge — AI-Powered Interview Preparation',
    template: '%s | PrepEdge',
  },
  description: 'Practice mock interviews with Groq LLaMA 3.3, get instant AI feedback, analyse your resume for ATS compatibility, and land your dream job at Google, Amazon, Microsoft, Flipkart.',
  keywords: ['interview preparation', 'mock interview', 'AI interview coach', 'resume analyser', 'ATS score', 'LangChain', 'Groq LLaMA', 'job preparation'],
  authors: [{ name: 'PrepEdge' }],
  openGraph: {
    type: 'website', locale: 'en_IN',
    siteName: 'PrepEdge',
    title: 'PrepEdge — AI-Powered Interview Preparation',
    description: 'Practice mock interviews, get AI feedback, and land your dream job.',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'PrepEdge' }],
  },
  twitter: { card: 'summary_large_image', title: 'PrepEdge', description: 'AI Interview Preparation with Groq LLaMA 3.3' },
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: '/logo-active.png?v=21', type: 'image/png' }
    ],
    shortcut: '/logo-active.png?v=21',
    apple: '/logo-active.png?v=21',
  },
};

export const viewport = {
  themeColor: '#3b82f6',
  width: 'device-width',
  initialScale: 1,
};

export const dynamic = 'force-dynamic';

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var stored = localStorage.getItem('prepedge-theme');
                  var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                  var dark = stored === 'dark' || (!stored && prefersDark);
                  if (dark) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (_) {}
              })();
            `
          }}
        />
        <ErrorBoundary>
          <Providers>{children}</Providers>
        </ErrorBoundary>
        {/* Vercel Analytics — only active in production, zero-config */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
