import type { NextRequest } from "next/server"

import { respond } from "@/lib/api"
import { getScreenerPage } from "@/lib/market/data"
import { parseScreenerParams } from "@/lib/market/screener-params"

export async function GET(request: NextRequest) {
  const params = parseScreenerParams(request.nextUrl.searchParams)
  return respond(async () => Response.json(await getScreenerPage(params)))
}
