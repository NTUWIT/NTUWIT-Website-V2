import type { NextConfig } from "next";

// The matching model runs inside the server function. Ship the Linux runtime and the model file, and
// leave out the Mac and Windows copies, which alone would take the function past Vercel's 250 MB limit.
const MATCH_ROUTE = "/beyond-binary/match";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    // transformers.js loads the runtime through createRequire, which the bundler cannot follow, so its
    // JavaScript has to be listed as well.
    [MATCH_ROUTE]: [
      "./models/**/*",
      "./node_modules/onnxruntime-common/package.json",
      "./node_modules/onnxruntime-common/dist/cjs/**/*",
      "./node_modules/onnxruntime-node/package.json",
      "./node_modules/onnxruntime-node/dist/**/*.js",
      "./node_modules/onnxruntime-node/bin/napi-v*/linux/x64/*",
    ],
  },
  outputFileTracingExcludes: {
    "/*": [
      "./node_modules/onnxruntime-node/bin/napi-v*/darwin/**",
      "./node_modules/onnxruntime-node/bin/napi-v*/win32/**",
      "./node_modules/onnxruntime-node/bin/napi-v*/linux/arm64/**",
      "./node_modules/onnxruntime-web/**",
    ],
  },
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
