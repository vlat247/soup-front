import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// The brief requires a plain folder of static files (dist/index.html) that
// loads ./site.json at runtime and uses hash routes (/#/projects/<id>).
// `next dev` keeps its cache in .next so it never ends up inside dist/.
const nextConfig = (phase: string): NextConfig => ({
  output: "export",
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next" : "dist",
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
});

export default nextConfig;
