import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // /search renders on each request and reads the processed data from disk.
  outputFileTracingIncludes: {
    "/search": ["./data/processed/**/*"],
  },
};

export default nextConfig;
