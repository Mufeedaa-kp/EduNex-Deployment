import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "https://edunex-api.duckdns.org/api/:path*",
      },
    ];
  },
};

export default nextConfig;