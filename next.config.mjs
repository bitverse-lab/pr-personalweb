const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Self-contained server for the Docker image only (the Dockerfile sets NEXT_OUTPUT). On Windows a
  // local standalone build leaves pnpm symlinks in .next/standalone that `next dev` cannot delete (EPERM).
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // The site never uses next/image, so the built-in image optimizer endpoint (/_next/image) is switched off:
  // it is unnecessary attack surface, and Next 14 has published vulnerabilities in it.
  images: { unoptimized: true },
  experimental: {
    // react-pdf must run as a plain Node dependency (not bundled) inside the CV download route
    serverComponentsExternalPackages: ["@react-pdf/renderer"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Private workspace and sign-in must never be indexed or cached by shared caches.
      {
        source: "/me/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
      { source: "/login", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
};

export default nextConfig;
