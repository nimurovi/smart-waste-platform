import type { NextConfig } from "next";

// On Vercel, browser authentication must share the Next.js page's host.
// Local development retains its original direct Express URLs.
const hosted = process.env.VERCEL === "1";
const backend = process.env.NEXT_PUBLIC_API_URL;

if (hosted) {
  if (!backend || !URL.canParse(backend) ||
      !backend.startsWith("https://") || new URL(backend).origin !== backend ||
      ["localhost", "127.0.0.1", "[::1]"].includes(new URL(backend).hostname) ||
      [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
        .includes(new URL(backend).host)) {
    throw new Error("Set NEXT_PUBLIC_API_URL to the HTTPS backend origin without a trailing slash.");
  }
}

const nextConfig: NextConfig = {
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  env: {
    NEXT_PUBLIC_SW_AUTH_PROXY: hosted ? "1" : "0",
    NEXT_PUBLIC_SW_COMPACT_UPLOADS: hosted ? "1" : "0",
  },
  async rewrites() {
    if (!hosted) return [];
    return [
      {
        source: "/api/auth/:path*",
        destination: backend + "/api/auth/:path*",
      },
    ];
  },
  async headers() {
    if (!hosted) return [];
    return [
      {
        source: "/api/auth/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
