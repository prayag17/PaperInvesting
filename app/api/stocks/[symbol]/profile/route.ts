import { errorResponse, respond } from "@/lib/api"
import { getStockProfile } from "@/lib/market/data"
import { parseSymbol } from "@/lib/market/symbol"

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/stocks/[symbol]/profile">
) {
  const symbol = parseSymbol((await params).symbol)
  if (!symbol) return errorResponse("Invalid symbol", 400)

  return respond(async () => {
    const profile = await getStockProfile(symbol)
    return profile
      ? Response.json(profile)
      : errorResponse("Stock not found", 404)
  })
}
