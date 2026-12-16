# PaperInvesting

Prices, movers and charts for stocks listed in India. Built with Next.js 16,
shadcn/ui, TanStack Query and TradingView's
[Lightweight Charts](https://github.com/tradingview/lightweight-charts).

```bash
pnpm install
pnpm dev
```

There's nothing to configure: the data comes from Yahoo Finance, the NSE's
published files and newspapers' RSS feeds, and needs no API key. Logos come from Financial Modeling Prep, also without a key, and stocks
it doesn't cover show their initials.

## How data flows

| Where                | What it does                                                          |
| -------------------- | --------------------------------------------------------------------- |
| `lib/yahoo/`         | Talks to Yahoo: session cookie and crumb, retries, timeouts, payloads |
| `lib/market/data`    | Turns payloads into our own types and caches them with `use cache`    |
| `lib/market/search`  | Full-text index of every NSE stock, rebuilt daily                     |
| `lib/nse/`           | Reads the files the NSE publishes after each trading day              |
| `lib/rss`            | Reads RSS feeds                                                       |
| `lib/archive`        | Keeps news and big trades in `.data/`, as sources drop old ones       |
| `app/api/`           | Exposes those reads over HTTP                                         |
| `lib/market/queries` | TanStack Query options that poll the API from the browser             |

Pages render on the server with the data already in place, then refresh in the
browser every 15 seconds while the market is open (every minute for the chart).

## Market hours

The banner on the home page works from the clock and `lib/market/calendar`, not
from Yahoo. Two things there need upkeep:

- **Holidays.** The NSE announces the next year's in December. Add the ones that
  move, such as Holi and Diwali, to `MOVING_HOLIDAYS`. Until then, the banner
  notices an unlisted holiday only at 9:45 am, when there are still no trades.
- **Session times.** They last changed on 7 December 2026.

Special sessions, such as Muhurat trading on Diwali, aren't covered.

## Financial results

`/stocks/:symbol/financials` explains a company's accounts to people who have
never read any. It has three parts:

- `lib/market/financials` turns Yahoo's figures into periods, and works out a
  quarter that Yahoo skipped when the full year gives it away.
- `lib/market/health` runs the checks behind the warnings. They're rules of
  thumb, and each one is left out when its figures are missing. Banks and
  insurers skip the ones about debt and cash flow.
- `lib/market/glossary` explains every term. Wrap a label in `<Term>` to make
  it explain itself; `/learn` lists them all.

## News flags

`/news` and each stock's "News and big trades" page pick out warnings and plus
points for people who hold shares for years.

- `lib/market/news` collects headlines from five newspapers' feeds and filings
  from the NSE's, and keeps them for 30 days.
- `lib/market/company-names` works out which companies a headline is about, and
  leaves out names that stay ambiguous.
- `lib/market/news-signals` holds the rules: what an event looks like, and what
  it means for a shareholder. The first one that fits wins.

The rules are patterns, not a language model, so they miss some events and
misread others. That's why a flag always comes with its headline. When you change
a rule, try it on the headlines in `.data/news.json`.

## Big trades

`/activity` uses the NSE's daily files, which come out in the evening.

- **Unusual trading** means over ₹10 crore, and at least three times the median
  of the 20 sessions before. It compares rupees rather than share counts, as
  those jump when a share is split.
- **Kept past the day** is the NSE's delivery percentage. It tells investors
  from day traders.
- **Block and bulk deals** leave out traders who bought and sold the same stock
  on the same day.

## Valuation and shortlists

- The **industry P/E** is the median of profitable companies worth over ₹500
  crore in the same industry. With fewer than four of them, it falls back to the
  sector.
- **What has to go right?** turns the price into the profit growth it takes to
  earn a chosen return. It makes no prediction.
- `/ideas` has five shortlists. `lib/market/ideas` holds their rules.

## API

Symbols are Yahoo's: `RELIANCE.NS` for the NSE, `RELIANCE.BO` for the BSE.
Without a suffix, the NSE is assumed. Errors look like `{ "error": "…" }`.

| Endpoint                             | Returns                                                     |
| ------------------------------------ | ----------------------------------------------------------- |
| `GET /api/market/indices`            | Headline and sector indices                                 |
| `GET /api/market/movers`             | Gainers, losers, most active and breadth                    |
| `GET /api/market/news`               | Warnings, plus points, headlines and filings                |
| `GET /api/market/activity`           | Unusual trading, and block and bulk deals                   |
| `GET /api/ideas?find=`               | A shortlist: `steady` (default), `fairPrice`, `growing`, …  |
| `GET /api/stocks`                    | Screener over every NSE stock, 25 to a page                 |
| `GET /api/stocks/search?q=`          | Stocks matching a name, symbol, initials or sector          |
| `GET /api/stocks/:symbol`            | Latest quote                                                |
| `GET /api/stocks/:symbol/profile`    | Fundamentals, shareholding and company details              |
| `GET /api/stocks/:symbol/financials` | Yearly and quarterly results, cash flows and balance sheets |
| `GET /api/stocks/:symbol/history`    | Candles                                                     |
| `GET /api/stocks/:symbol/news`       | The past month's news, with its flags                       |
| `GET /api/stocks/:symbol/activity`   | Daily trading, and block and bulk deals                     |
| `GET /api/stocks/:symbol/valuation`  | Industry and Nifty 50 P/E, and similar companies            |
| `GET /api/stocks/:symbol/logo`       | Company logo as a PNG, or a 204 if there is none            |

### Screener parameters

- `move`: `all`, `gainers`, `losers`
- `cap`: `all`, `large`, `mid`, `small`
- `sector`: `all`, `technology`, `financial-services`, … (see
  `lib/market/screener-params.ts`)
- `sort`: `marketCap`, `price`, `change`, `volume`
- `order`: `desc`, `asc`
- `page`: from 1

### History parameters

Either a range or dates, plus an interval:

```
/api/stocks/TCS/history?range=1y&interval=1d
/api/stocks/TCS/history?from=2025-01-01&to=2025-06-30&interval=1d
```

- `range`: `1d`, `5d`, `1mo`, `3mo`, `6mo`, `1y` (default), `2y`, `5y`, `10y`,
  `ytd`, `max`
- `interval`: `1m`, `2m`, `5m`, `15m`, `30m`, `60m`, `90m`, `1h`, `4h`, `1d`
  (default), `5d`, `1wk`, `1mo`, `3mo`

Yahoo keeps short intervals for a short time: about 8 days for `1m` and 60 days
for `5m`. Asking for more returns a 422.

## Limits

Yahoo's API is unofficial. It can change or block requests without notice, its
terms don't cover redistribution, and prices can be delayed by up to 15 minutes.
Don't use it to place real trades.

The NSE's files and the newspapers' feeds have terms of their own. Check them
before you put this app in front of the public.

The NSE only lists the latest day of block and bulk deals, so `.data/` fills up
on the days the app is used. It needs a disk that keeps files: where there is
none, as on most serverless hosts, the app works but has no history of deals.
