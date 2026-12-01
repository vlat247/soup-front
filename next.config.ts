import type { NextConfig } from "next";

// The brief requires a plain folder of static files (dist/index.html) that
// loads ./site.json at runtime and uses hash routes (/#/projects/<id>).
const nextConfig: NextConfig = {
  output: "export",
  distDir: "dist",
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
