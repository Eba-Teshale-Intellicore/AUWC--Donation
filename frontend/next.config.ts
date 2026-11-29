import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  skipTrailingSlashRedirect: true,
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "https://donation-and-ticket.onrender.com/api/:path*/",
      },
    ];
  },
};

export default nextConfig;

// What does this do?

// When your frontend requests:
// https://frontend-psi-red-28.vercel.app/api/v1/auth/csrf/

// Next.js forwards the request to:
// https://donation-and-ticket.onrender.com/api/v1/auth/csrf/

// The browser communicates with Vercel, not directly with Render.
