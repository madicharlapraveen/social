import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@social/core", "@social/db", "@social/providers"],
};

export default nextConfig;
