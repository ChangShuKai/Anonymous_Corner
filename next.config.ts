import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["argon2", "@electric-sql/pglite", "pg"],
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
