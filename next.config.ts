import type { NextConfig } from "next";

const authApiOrigin = process.env.AUTH_API_ORIGIN ?? "http://127.0.0.1:3000";

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: ["sharp", "heic-convert", "heic-decode"],
  async headers() {
    return [
      {
        source: "/payment/return",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
      {
        source: "/",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/",
        has: [{ type: "query", key: "payment" }],
        destination: "/payment/return",
        permanent: false,
      },
      {
        source: "/account",
        has: [{ type: "query", key: "payment" }],
        destination: "/payment/return",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${authApiOrigin}/api/v1/:path*`,
      },
      {
        source: "/api/payment/:path*",
        destination: `${authApiOrigin}/api/v1/payment/:path*`,
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      "*.svg": {
        condition: { query: "?url" },
        type: "asset",
      },
    },
  },
};

export default nextConfig;
