import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Next blocks cross-origin dev requests by default, which means a phone
  // hitting this machine by LAN address gets a half-working page. Dev only.
  allowedDevOrigins: ["192.168.1.*"],
  // Both headers: X-Frame-Options covers browsers that predate frame-ancestors.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
