/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['mongoose', 'pdf-parse', 'bcryptjs'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'i.pravatar.cc',
      },
      {
        protocol: 'https',
        hostname: 'xubohuah.github.io',
      },
    ],
  },
  allowedDevOrigins: ['*.replit.dev', '*.replit.app', '*.pike.replit.dev', '*.worf.replit.dev'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
        ],
      },
      {
        source: '/api/:path*',
        headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
      },
    ];
  },
  async redirects() {
    // The demo site has no accounts or public pages of its own, so visitors can't get lost in a copy.
    const main = (process.env.NEXT_PUBLIC_MAIN_SITE || 'https://prepedge-v2.vercel.app').replace(/\/+$/, '');
    const demo = process.env.NEXT_PUBLIC_DEMO_MODE !== '1' ? [] : [
      ...['/', '/login'].map(source => ({ source, destination: '/demo', permanent: false })),
      ...['/signup', '/forgot-password', '/pricing', '/contact', '/terms', '/privacy'].map(source => ({ source, destination: main + source, permanent: false })),
    ];
    return [
      ...demo,
      {
        source: '/favicon.ico',
        destination: '/mark.svg',
        permanent: false,
      },
    ];
  },
};

module.exports = nextConfig;
