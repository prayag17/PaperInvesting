import { errorResponse, respond } from "@/lib/api"
import { getTicker, parseSymbol } from "@/lib/market/symbol"

const LOGO_BASE_URL = "https://images.financialmodelingprep.com/symbol"
const DAY_SECONDS = 24 * 60 * 60

/**
 * Yahoo has no logos, so these come from Financial Modeling Prep. Going through
 * our server keeps visitors' browsers from contacting a third party.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/stocks/[symbol]/logo">
) {
  const symbol = parseSymbol((await params).symbol)
  if (!symbol) return errorResponse("Invalid symbol", 400)

  return respond(async () => {
    // Logos are filed under the NSE symbol only.
    const file = encodeURIComponent(`${getTicker(symbol)}.NS.png`)
    const logo = await fetch(`${LOGO_BASE_URL}/${file}`, {
      signal: AbortSignal.timeout(10_000),
    })

    if (!logo.ok || logo.headers.get("content-type") !== "image/png") {
      // Saves asking again on every visit, unless the source is just down.
      const maxAge = logo.status === 404 ? DAY_SECONDS : 60
      // Not a 404, which browsers would log as an error for every such stock.
      return new Response(null, {
        status: 204,
        headers: { "cache-control": `public, max-age=${maxAge}` },
      })
    }
    return new Response(logo.body, {
      headers: {
        "content-type": "image/png",
        "cache-control": `public, max-age=${30 * DAY_SECONDS}`,
        "x-content-type-options": "nosniff",
      },
    })
  })
}
