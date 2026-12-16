import { errorResponse, respond } from "@/lib/api"
import { getQuote } from "@/lib/market/data"
import { parseSymbol } from "@/lib/market/symbol"

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/stocks/[symbol]">
) {
  const symbol = parseSymbol((await params).symbol)
  if (!symbol) return errorResponse("Invalid symbol", 400)

  return respond(async () => {
    const quote = await getQuote(symbol)
    return quote ? Response.json(quote) : errorResponse("Stock not found", 404)
  })
}
