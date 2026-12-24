// Derived from R2_PUBLIC_BASE_URL so the allowed image host has a single source
// of truth. Hardcoding it would silently break images whenever the bucket domain
// changes. The fallback keeps `next build` working without R2 credentials.
const objectStorageHost = (() => {
  const base = process.env.R2_PUBLIC_BASE_URL;
  if (!base) return "img.moodshaker.de";
  try {
    return new URL(base).hostname;
  } catch {
    return "img.moodshaker.de";
  }
})();

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // `page.dev.tsx` is a page only while developing: the specimen wall never reaches a build.
  pageExtensions: process.env.NODE_ENV === "production" ? ["tsx", "ts"] : ["dev.tsx", "tsx", "ts"],
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  images: {
    // Next multiplies this by 0.625 for AVIF.
    // 90 is what pages opened before 3.10 ask for; without it they lose their pictures to a deploy. Remove it in the release after.
    qualities: [90, 100],
    // AVIF is less than half of the WebP, most of which is the cut-out's transparency.
    formats: ["image/avif", "image/webp"],
    // A day, for the default's four hours. Photographs never change under one address, but `seeds:build cutouts` writes cut-outs anew under theirs.
    minimumCacheTTL: 24 * 60 * 60,
    // Development only: proxies with fake-IP DNS (Clash, Surge) resolve the
    // bucket's domain into 198.18.0.0/15, which the optimizer's SSRF guard
    // rejects. Production keeps the guard.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
    // Generated cocktail images are served from the R2 bucket's custom domain.
    remotePatterns: [
      {
        protocol: "https",
        hostname: objectStorageHost,
      },
    ],
  },
  // The 0.x result page read the drink from browser storage; private drinks now
  // live at /drink/[id], so old bookmarks go back to the questionnaire.
  async redirects() {
    return [
      {
        source: "/:lang(cn|en)/cocktail/recommendation",
        destination: "/:lang/questions",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // No Content-Security-Policy here. It is set per-request in `proxy.ts`,
          // which is the only place a nonce can be generated. The static header
          // this replaces allowed `script-src 'unsafe-inline'`, permitting exactly
          // the inline injection a CSP exists to prevent.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          ...(process.env.NODE_ENV === "production"
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=31536000; includeSubDomains",
                },
              ]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
