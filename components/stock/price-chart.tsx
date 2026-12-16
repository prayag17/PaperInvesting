"use client"

import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts"
import { useEffect, useRef, useState } from "react"

import { PriceChange } from "@/components/price-change"
import { useIsDark } from "@/hooks/use-is-dark"
import { formatNumber, formatQuantity } from "@/lib/format"
import { isIntraday } from "@/lib/market/history-params"
import type { Candle, History } from "@/lib/market/types"

export type ChartType = "candles" | "line"

const IST_OFFSET_SECONDS = 5.5 * 60 * 60

/** The chart only knows UTC, so shift the clock to make it read as IST. */
function toChartTime(candle: Candle) {
  return (candle.time + IST_OFFSET_SECONDS) as UTCTimestamp
}

/**
 * Reads a theme color as `rgba()`, since the chart can't parse the `oklch()`
 * that our tokens use. Painting a pixel lets the browser convert it.
 */
function createColorReader() {
  const styles = getComputedStyle(document.documentElement)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 1
  const context = canvas.getContext("2d", { willReadFrequently: true })!

  return (token: string, opacity = 1) => {
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = styles.getPropertyValue(token)
    context.fillRect(0, 0, 1, 1)
    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data
    return `rgba(${red}, ${green}, ${blue}, ${(alpha / 255) * opacity})`
  }
}

interface ChartHandle {
  chart: IChartApi
  volume: ISeriesApi<"Histogram">
  setCandles: (candles: Candle[], isUp: boolean) => void
  volumeColors: { up: string; down: string }
}

export default function PriceChart({
  history,
  type,
  label,
}: {
  history: History
  type: ChartType
  label: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<ChartHandle>(null)
  const isDark = useIsDark()
  const [hoveredTime, setHoveredTime] = useState<number | null>(null)

  const { symbol, candles, interval, previousClose } = history
  const hasTime = isIntraday(interval)
  const firstTime = candles[0]?.time
  // Moves are measured against the close before the range began.
  const base = previousClose ?? candles[0]?.open
  const isUp = (candles.at(-1)?.close ?? 0) >= base

  // Create the chart. A new one for each look is simpler than restyling it.
  useEffect(() => {
    const readColor = createColorReader()
    const border = readColor("--border")
    const gain = readColor("--gain")
    const loss = readColor("--loss")

    const chart = createChart(containerRef.current!, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: readColor("--muted-foreground"),
        fontFamily: getComputedStyle(document.body).fontFamily,
      },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: border },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: border },
      timeScale: { borderColor: border, secondsVisible: false },
      localization: { locale: "en-IN" },
      // Let touch users scroll the page past the chart.
      handleScroll: { vertTouchDrag: false },
    })

    let setCandles: ChartHandle["setCandles"]
    if (type === "candles") {
      const series = chart.addSeries(CandlestickSeries, {
        upColor: gain,
        downColor: loss,
        wickUpColor: gain,
        wickDownColor: loss,
        borderVisible: false,
      })
      setCandles = (candles) =>
        series.setData(
          candles.map((candle) => ({
            time: toChartTime(candle),
            open: candle.open,
            high: candle.high,
            low: candle.low,
            close: candle.close,
          }))
        )
    } else {
      const series = chart.addSeries(AreaSeries, { lineWidth: 2 })
      setCandles = (candles, isUp) => {
        const token = isUp ? "--gain" : "--loss"
        series.applyOptions({
          lineColor: readColor(token),
          topColor: readColor(token, 0.3),
          bottomColor: readColor(token, 0.02),
        })
        series.setData(
          candles.map((candle) => ({
            time: toChartTime(candle),
            value: candle.close,
          }))
        )
      }
    }

    // Volume sits in the bottom fifth, behind the prices.
    const volume = chart.addSeries(HistogramSeries, {
      priceScaleId: "volume",
      priceFormat: { type: "volume" },
      priceLineVisible: false,
      lastValueVisible: false,
    })
    volume.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } })

    chart.subscribeCrosshairMove(({ time }) => {
      setHoveredTime(typeof time === "number" ? time : null)
    })

    handleRef.current = {
      chart,
      volume,
      setCandles,
      volumeColors: {
        up: readColor("--gain", 0.3),
        down: readColor("--loss", 0.3),
      },
    }
    return () => {
      handleRef.current = null
      chart.remove()
    }
  }, [type, isDark])

  // Fill it in. Also needed after the effect above has made a new chart.
  useEffect(() => {
    const handle = handleRef.current
    if (!handle) return
    handle.setCandles(candles, isUp)
    handle.volume.setData(
      candles.map((candle) => ({
        time: toChartTime(candle),
        value: candle.volume,
        color:
          candle.close >= candle.open
            ? handle.volumeColors.up
            : handle.volumeColors.down,
      }))
    )
    handle.chart.applyOptions({ timeScale: { timeVisible: hasTime } })
  }, [candles, isUp, hasTime, type, isDark])

  // Show the whole range at first, but leave the zoom alone on live updates.
  useEffect(() => {
    handleRef.current?.chart.timeScale().fitContent()
  }, [symbol, interval, firstTime, type, isDark])

  const hovered =
    hoveredTime === null
      ? undefined
      : candles.find((candle) => toChartTime(candle) === hoveredTime)
  const shown = hovered ?? candles.at(-1)

  return (
    <div className="flex animate-in flex-col gap-3 duration-300 fade-in">
      {shown && base ? (
        <dl className="flex min-h-5 flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
          <LegendValue label="Open" value={formatNumber(shown.open)} />
          <LegendValue label="High" value={formatNumber(shown.high)} />
          <LegendValue label="Low" value={formatNumber(shown.low)} />
          <LegendValue label="Close" value={formatNumber(shown.close)} />
          <LegendValue label="Volume" value={formatQuantity(shown.volume)} />
          <LegendValue
            label="Over range"
            value={
              <PriceChange
                changePercent={((shown.close - base) / base) * 100}
              />
            }
          />
        </dl>
      ) : null}
      <div
        ref={containerRef}
        role="img"
        aria-label={label}
        className="h-80 w-full sm:h-112"
      />
    </div>
  )
}

function LegendValue({
  label,
  value,
}: {
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  )
}
