import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    // Live prices. The short `expire` also keeps them out of the prerendered
    // shell, so a build never bakes in (or waits on) market data.
    quotes: { stale: 30, revalidate: 10, expire: 60 },
    // Feeds gain a story every few minutes.
    news: { stale: 300, revalidate: 600, expire: 3600 },
  },
}

export default nextConfig
