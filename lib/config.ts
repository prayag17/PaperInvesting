/*
 * How this instance of the app behaves. A public instance follows SEBI's rule
 * for educational use: market prices at least 30 days old, and no wording that
 * reads like a recommendation.
 *
 * Set `NEXT_PUBLIC_PERSONAL_INSTANCE=true` before `pnpm build` (or `pnpm dev`)
 * on a private, self-hosted instance that only you use, to get live prices and
 * the full wording. Never set it on an instance that others can reach.
 *
 * `NEXT_PUBLIC_` because the browser needs to know too. It's read when the app
 * is built, so rebuild after changing it.
 */

export const IS_PERSONAL_INSTANCE =
  process.env.NEXT_PUBLIC_PERSONAL_INSTANCE === "true"

/** How old market prices must be before they're shown. */
export const PRICE_DELAY_DAYS = IS_PERSONAL_INSTANCE ? 0 : 30

export const IS_DELAYED = PRICE_DELAY_DAYS > 0
