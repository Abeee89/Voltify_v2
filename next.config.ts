import type { NextConfig } from 'next';

// Baseline response headers (`SECURITY-CHECKLIST.md` SEC-SC-03): MIME sniffing off,
// referrer limited, framing denied, so the frame denial does not depend on a later
// per-route CSP. The full content-security-policy baseline is owned by M11.
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
