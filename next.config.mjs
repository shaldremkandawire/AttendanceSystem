/** @type {import('next').NextConfig} */
const nextConfig = {
  // Emit a literal even when the optional env var is absent. This lets the
  // bundler eliminate the sample data import from real deployments.
  env: {
    NEXT_PUBLIC_WORKSURE_DEMO: process.env.NEXT_PUBLIC_WORKSURE_API_URL
      ? 'false'
      : (process.env.NEXT_PUBLIC_WORKSURE_DEMO ?? String(process.env.NODE_ENV === 'development')),
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          // The employee app needs the camera (QR scan) and location (workplace check).
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), geolocation=(self), microphone=()',
          },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ]
  },
}

export default nextConfig
