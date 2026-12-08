import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Two root layouts ((wit) and (beyond-binary)) means no shared layout to
    // build a 404 from, so unmatched URLs use app/global-not-found.tsx.
    globalNotFound: true,
    serverActions: {
      // The console saves a problem, tests included, through a server action.
      // The default 1 MB cannot hold a few LeetCode-sized inputs; Vercel's own
      // request ceiling is 4.5 MB, so stay under it.
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;
