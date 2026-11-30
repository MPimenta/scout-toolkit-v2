const isProduction = process.env['NODE_ENV'] === 'production';

/**
 * The page policy. It is sent as Report-Only first: the browser reports what it would block and
 * blocks nothing, so a missed source cannot break a page. Next.js writes inline scripts and styles
 * without a nonce, hence 'unsafe-inline'; the dev server also needs 'unsafe-eval'.
 * The service worker (/sw.js) and the manifest are same-origin, so worker-src and manifest-src
 * stay 'self'.
 */
const pagePolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join('; ');

/** The parts of the policy that cannot break a page, enforced from the start. */
const enforcedPolicy = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'";

const securityHeaders = [
  { key: 'Content-Security-Policy', value: enforcedPolicy },
  { key: 'Content-Security-Policy-Report-Only', value: pagePolicy },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  ...(isProduction ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Self-contained server for the container image (Azure App Service).
  output: 'standalone',
  // Playwright runs its own dev servers with a separate build dir so they never
  // clash with a developer's `npm run dev` (see playwright.config.ts).
  distDir: process.env['NEXT_DIST_DIR'] || '.next',
  images: {
    domains: ['lh3.googleusercontent.com', 'cdn.orgo.space', 'eaep.escoteiros.pt'],
  },
  // The release notes page reads this file at request time, so the standalone bundle must carry it.
  outputFileTracingIncludes: {
    '/admin/notas-de-versao': ['./docs/release-notes.md'],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // experimental: {
  //   optimizeCss: true,
  // },
};

export default nextConfig;
