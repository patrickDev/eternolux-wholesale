import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Force-include @libsql/isomorphic-ws web shim in the output trace.
  // The workerd-condition export (web.mjs) is not auto-traced because Next.js
  // resolves node condition at build time, but CF Workers needs the web variant.
  outputFileTracingIncludes: {
    "/**": [
      "./node_modules/@libsql/isomorphic-ws/web.mjs",
      "./node_modules/@libsql/isomorphic-ws/web.cjs",
    ],
  },
};

export default nextConfig;
