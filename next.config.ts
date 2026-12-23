import type { NextConfig } from "next";

const authApiOrigin = process.env.AUTH_API_ORIGIN ?? "http://127.0.0.1:3000";

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: ["sharp", "heic-convert", "heic-decode"],
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: `${authApiOrigin}/api/auth/:path*`,
      },
      {
        source: "/api/wallets",
        destination: `${authApiOrigin}/api/wallets`,
      },
      {
        source: "/api/wallets/:path*",
        destination: `${authApiOrigin}/api/wallets/:path*`,
      },
      {
        source: "/api/payments/:path*",
        destination: `${authApiOrigin}/api/payments/:path*`,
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
