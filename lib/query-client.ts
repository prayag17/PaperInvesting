import { defaultShouldDehydrateQuery, QueryClient } from "@tanstack/react-query"

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Above 0 so data hydrated from the server isn't refetched on mount.
        staleTime: 60 * 1000,
      },
      dehydrate: {
        // Include pending queries so Server Components can prefetch without
        // awaiting and stream the result to the client.
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) ||
          query.state.status === "pending",
      },
    },
  })
}

let browserQueryClient: QueryClient | undefined

export function getQueryClient() {
  // Never share a client between requests on the server, but keep a single one
  // in the browser so the cache survives re-renders.
  if (typeof window === "undefined") return makeQueryClient()
  browserQueryClient ??= makeQueryClient()
  return browserQueryClient
}
