import {
  dehydrate,
  HydrationBoundary,
  type QueryClient,
} from "@tanstack/react-query"
import { connection } from "next/server"

import { getQueryClient } from "@/lib/query-client"

/**
 * Hands server-fetched data to the client queries below it. Render it inside
 * `<Suspense>`. A failed prefetch isn't fatal: the client tries again.
 */
export async function HydrateQueries({
  prefetch,
  children,
}: {
  prefetch: (queryClient: QueryClient) => Promise<unknown>
  children: React.ReactNode
}) {
  await connection()
  const queryClient = getQueryClient()
  await prefetch(queryClient)

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      {children}
    </HydrationBoundary>
  )
}
