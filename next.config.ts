import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components / partial prerendering are off: every page here reads the session cookie,
  // so there's little static shell to gain. Pages render dynamically per request.
  experimental: {
    // Receipt uploads (the browser shrinks photos first; the server caps files at 4 MB).
    serverActions: { bodySizeLimit: "5mb" },
  },
  // Nobody can put the site in a frame of theirs (a tap there could press Delete here), and a file is only ever read as what it
  // says it is.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }];
  },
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
