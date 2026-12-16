import "server-only"

/**
 * Low-level client for Yahoo Finance's unofficial JSON API.
 *
 * Most endpoints want a session cookie plus a matching "crumb" token. Both are
 * anonymous, so one session is shared by the whole server and replaced when
 * Yahoo rejects it.
 */

const BASE_URL = "https://query1.finance.yahoo.com"
const COOKIE_URL = "https://fc.yahoo.com/"
const TIMEOUT_MS = 10_000
// Yahoo turns away clients that don't look like a browser.
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

export class YahooError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
    this.name = "YahooError"
  }
}

interface Session {
  cookie: string
  crumb: string
}

let currentSession: Promise<Session> | undefined

async function createSession(): Promise<Session> {
  // Responds with a 404, but sets the cookie we need.
  const cookieResponse = await fetch(COOKIE_URL, {
    headers: { "user-agent": USER_AGENT },
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const cookie = cookieResponse.headers
    .getSetCookie()
    .map((value) => value.split(";", 1)[0])
    .join("; ")

  const crumbResponse = await fetch(`${BASE_URL}/v1/test/getcrumb`, {
    headers: { "user-agent": USER_AGENT, cookie },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const crumb = await crumbResponse.text()

  if (!crumbResponse.ok || !crumb || crumb.includes("<")) {
    throw new YahooError("Could not start a session", crumbResponse.status)
  }
  return { cookie, crumb }
}

function getSession() {
  if (!currentSession) {
    const session = createSession()
    currentSession = session
    // Don't hold on to a failed attempt; let the next request try again.
    session.catch(() => discardSession(session))
  }
  return currentSession
}

function discardSession(session: Promise<Session>) {
  // Another request may already have replaced it.
  if (currentSession === session) currentSession = undefined
}

interface RequestOptions {
  params?: Record<string, string | number | undefined>
  /** Sent as JSON with POST. */
  body?: unknown
}

export async function yahooRequest<T>(
  path: string,
  { params = {}, body }: RequestOptions = {}
): Promise<T> {
  const url = new URL(path, BASE_URL)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, String(value))
  }

  for (let attempt = 0; ; attempt++) {
    const session = getSession()
    const { cookie, crumb } = await session
    url.searchParams.set("crumb", crumb)

    const response = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: {
        "user-agent": USER_AGENT,
        cookie,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })

    if (response.ok) return (await response.json()) as T

    if ((response.status === 401 || response.status === 403) && attempt === 0) {
      discardSession(session)
      continue
    }
    throw new YahooError(await readError(response), response.status)
  }
}

/** Errors look like `{ [endpoint]: { error: { description } } }`. */
async function readError(response: Response) {
  const fallback = `Yahoo Finance responded with ${response.status}`
  try {
    const payload = (await response.json()) as Record<
      string,
      { error?: { description?: string } }
    >
    return Object.values(payload)[0]?.error?.description ?? fallback
  } catch {
    return fallback
  }
}
