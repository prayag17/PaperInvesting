import { connection } from "next/server"

import { respond } from "@/lib/api"
import { getIndices } from "@/lib/market/data"

export async function GET() {
  await connection()
  return respond(async () => Response.json(await getIndices()))
}
