import { connection } from "next/server"

import { respond } from "@/lib/api"
import { getMarketNews } from "@/lib/market/news"

export async function GET() {
  await connection()
  return respond(async () => Response.json(await getMarketNews()))
}
