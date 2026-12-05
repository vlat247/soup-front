import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// The brief requires a plain folder of static files (dist/index.html) that
// loads ./site.json at runtime and uses hash routes (/#/projects/<id>).
// `next dev` keeps its cache in .next so it never ends up inside dist/.
//
// PAGES_BASE_PATH is only set by the GitHub Pages workflow, where the site
// lives under /<repo>/. The submission build (npm run zip) leaves it unset,
// so dist/ works from the root of any static server.
const basePath = process.env.PAGES_BASE_PATH || undefined;

const nextConfig = (phase: string): NextConfig => ({
  output: "export",
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next" : "dist",
  ...(basePath ? { basePath } : {}),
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
