import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    // Live prices. The short `expire` also keeps them out of the prerendered
    // shell, so a build never bakes in (or waits on) market data.
    // Refreshed a little faster than pages poll (5s), so each poll gets a
    // new price.
    quotes: { stale: 30, revalidate: 4, expire: 60 },
    // Feeds gain a story every few minutes.
    news: { stale: 300, revalidate: 600, expire: 3600 },
  },
  output: "standalone",
}

export default nextConfig
