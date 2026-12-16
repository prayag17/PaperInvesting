import { errorResponse, respond } from "@/lib/api"
import { getStockActivity } from "@/lib/market/activity"
import { parseSymbol } from "@/lib/market/symbol"

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/stocks/[symbol]/activity">
) {
  const symbol = parseSymbol((await params).symbol)
  if (!symbol) return errorResponse("Invalid symbol", 400)

  return respond(async () => Response.json(await getStockActivity(symbol)))
}
