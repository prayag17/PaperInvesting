import type { NextRequest } from "next/server"

import { errorResponse, respond } from "@/lib/api"
import { getHistory } from "@/lib/market/data"
import { parseHistoryWindow } from "@/lib/market/history-params"
import { parseSymbol } from "@/lib/market/symbol"

export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/stocks/[symbol]/history">
) {
  const symbol = parseSymbol((await params).symbol)
  if (!symbol) return errorResponse("Invalid symbol", 400)

  const window = parseHistoryWindow(request.nextUrl.searchParams)
  if ("error" in window) return errorResponse(window.error, 400)

  return respond(async () => {
    const result = await getHistory(symbol, window)
    switch (result.status) {
      case "ok":
        return Response.json(result.history)
      case "not-found":
        return errorResponse("Stock not found", 404)
      case "unavailable":
        return errorResponse(result.message, 422)
    }
  })
}
