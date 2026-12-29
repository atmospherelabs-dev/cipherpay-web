import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const isDev = process.env.NODE_ENV === 'development';

const csp = (frameAncestors: string) => [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `connect-src 'self' https://api.trongrid.io https://api.tronstack.io ${process.env.NEXT_PUBLIC_API_URL?.startsWith('/') ? '' : process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3080'}`,
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
  `frame-ancestors ${frameAncestors}`,
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

// Lightspeed Retail opens this one page inside its pay screen. No other page may be framed.
const LIGHTSPEED = `https://*.retail.lightspeed.app https://*.vendhq.com${isDev ? ' http://localhost:*' : ''}`;

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
];

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  async headers() {
    return [
      {
        source: '/((?!(?:en|es|pt|ar)/till/lightspeed/[^/]+$).*)',
        headers: [
          ...securityHeaders,
          { key: 'Content-Security-Policy', value: csp("'none'") },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        source: '/:locale(en|es|pt|ar)/till/lightspeed/:token',
        headers: [
          ...securityHeaders,
          { key: 'Content-Security-Policy', value: csp(LIGHTSPEED) },
          // The address holds the register token.
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
      {
        // Ticket scanning in Events needs the camera; the header is set on whichever page was loaded.
        source: '/:locale/dashboard/:path*',
        headers: [{ key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
