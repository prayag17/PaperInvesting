import { connection } from "next/server"

import { respond } from "@/lib/api"
import { getMarketActivity } from "@/lib/market/activity"

export async function GET() {
  await connection()
  return respond(async () => Response.json(await getMarketActivity()))
}
