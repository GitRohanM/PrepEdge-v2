const { contentPolicy } = require('./lib/site/content-security-policy');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Only on Vercel, which sets this itself. See lib/site/build-adapter.mjs.
  ...(process.env.NEXT_ADAPTER_PATH && { adapterPath: require.resolve('./lib/site/build-adapter.mjs') }),
  env: { BUILD_YEAR: String(new Date().getFullYear()) },
  serverExternalPackages: ['mongoose', 'unpdf', 'bcryptjs'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: contentPolicy() },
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
    return process.env.NEXT_PUBLIC_DEMO_MODE !== '1' ? [] : [
      ...['/', '/login'].map(source => ({ source, destination: '/demo', permanent: false })),
      ...['/signup', '/forgot-password', '/pricing', '/contact', '/terms', '/privacy'].map(source => ({ source, destination: main + source, permanent: false })),
    ];
  },
};

module.exports = nextConfig;
