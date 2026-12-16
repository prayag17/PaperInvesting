import type { NextRequest } from "next/server"

import { respond } from "@/lib/api"
import { parseIdea } from "@/lib/market/ideas"
import { getIdeaStocks } from "@/lib/market/valuation"

export async function GET(request: NextRequest) {
  const id = parseIdea(request.nextUrl.searchParams.get("find"))
  return respond(async () => Response.json(await getIdeaStocks(id)))
}
