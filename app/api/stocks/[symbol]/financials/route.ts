import { errorResponse, respond } from "@/lib/api"
import { getFinancials } from "@/lib/market/data"
import { parseSymbol } from "@/lib/market/symbol"

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/stocks/[symbol]/financials">
) {
  const symbol = parseSymbol((await params).symbol)
  if (!symbol) return errorResponse("Invalid symbol", 400)

  return respond(async () => {
    const financials = await getFinancials(symbol)
    return financials
      ? Response.json(financials)
      : errorResponse("No financial results for this stock", 404)
  })
}
