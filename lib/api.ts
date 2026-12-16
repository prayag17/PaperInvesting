import "server-only"

import { unstable_rethrow } from "next/navigation"

export function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status })
}

/** Runs a Route Handler, reporting anything it throws as an upstream failure. */
export async function respond(handler: () => Promise<Response>) {
  try {
    return await handler()
  } catch (error) {
    // Next.js throws its own errors for control flow.
    unstable_rethrow(error)
    console.error(error)
    return errorResponse("Market data is unavailable right now", 502)
  }
}
