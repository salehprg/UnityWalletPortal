import type { NextConfig } from "next";
import path from "node:path";

const allowedOrigins = (
  process.env.NEXT_PUBLIC_PORTAL_ALLOWED_ORIGINS ?? ""
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedFrameAncestors =
  allowedOrigins.length > 0 ? allowedOrigins.join(" ") : "'self'";

function getBundleCorsOrigin(): string {
  if (allowedOrigins.length === 1) {
    return allowedOrigins[0];
  }

  return "*";
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  webpack: (config) => {
    config.externals.push("pino-pretty", "lokijs", "encoding");
    config.resolve.fallback = { fs: false, net: false, tls: false };
    config.resolve.alias = {
      ...(config.resolve.alias ?? {}),
      "@wagmi/core/tempo": path.resolve(__dirname, "lib/shims/wagmi-tempo.ts"),
    };
    return config;
  },
  turbopack: {
    resolveAlias: {
      "@wagmi/core/tempo": "./lib/shims/wagmi-tempo.ts",
    },
  },
  async headers() {
    return [
      {
        source: "/portal",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${allowedFrameAncestors};`,
          },
        ],
      },
      {
        source: "/portal/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${allowedFrameAncestors};`,
          },
        ],
      },
      {
        source: "/portal-bundle.js",
        headers: [
          {
            key: "Access-Control-Allow-Origin",
            value: getBundleCorsOrigin(),
          },
          {
            key: "Access-Control-Allow-Methods",
            value: "GET, OPTIONS",
          },
          {
            key: "Cache-Control",
            value: "public, max-age=3600",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
