import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  experimental: {
    inlineCss: true,
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Next has no option for this: https://github.com/vercel/next.js/discussions/64330
      const nextPolyfills = require.resolve("next/dist/build/polyfills/polyfill-module");
      config.resolve.alias[nextPolyfills] = false;
    }
    return config;
  },
};

export default nextConfig;
