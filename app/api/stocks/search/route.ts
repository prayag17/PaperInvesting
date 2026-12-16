import type { NextRequest } from "next/server"

import { errorResponse, respond } from "@/lib/api"
import { searchStocks } from "@/lib/market/search"

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim().toLowerCase()
  if (!query || query.length > 50) {
    return errorResponse("q must be between 1 and 50 characters", 400)
  }
  return respond(async () => Response.json(await searchStocks(query)))
}
