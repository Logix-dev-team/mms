import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Where the system was before it moved under /portal, for bookmarks and invites sent earlier.
  async redirects() {
    const pages =
      "login|signup|start|invite|profile|settings|marketplaces|activity|products|orders|advertising|sales|reports";
    return [{ source: `/:page(${pages})/:rest*`, destination: "/portal/:page/:rest*", permanent: false }];
  },
  // The browser only talks to this app, so the API needs no CORS setup.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://127.0.0.1:4000"}/:path*` }];
  },
};

export default nextConfig;
