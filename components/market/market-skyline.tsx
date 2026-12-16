import { memo } from "react"

import { getMinuteOfDay, type MarketStatus } from "@/lib/market/calendar"
import { cn } from "@/lib/utils"

type Light = "dawn" | "day" | "dusk" | "night"

const LIGHT: Record<MarketStatus["state"], Light> = {
  preOpen: "dawn",
  regularTrading: "day",
  closingAuction: "dusk",
  matching: "dusk",
  postClose: "dusk",
  closed: "night",
}

/** A picture, so it keeps its colors in both themes. */
const PALETTES: Record<Light, Record<`--${string}`, string>> = {
  dawn: {
    "--sky-top": "#4b4a86",
    "--sky-middle": "#c9788c",
    "--sky-bottom": "#ffcf9a",
    "--orb": "#fff0c9",
    "--far": "#a0688b",
    "--near": "#39305c",
    "--detail": "#57497f",
    "--window": "#ffd98a",
  },
  day: {
    "--sky-top": "#2c7cc4",
    "--sky-middle": "#6cb1e2",
    "--sky-bottom": "#cfe8f3",
    "--orb": "#fff3b0",
    "--far": "#93bfdb",
    "--near": "#2b5680",
    "--detail": "#46759f",
    "--window": "#9fcbe6",
  },
  dusk: {
    "--sky-top": "#3a2a63",
    "--sky-middle": "#b64a62",
    "--sky-bottom": "#ff9d57",
    "--orb": "#ffd27a",
    "--far": "#8d3f62",
    "--near": "#2a1c45",
    "--detail": "#493060",
    "--window": "#ffc766",
  },
  night: {
    "--sky-top": "#0b1030",
    "--sky-middle": "#182150",
    "--sky-bottom": "#35407a",
    "--orb": "#eef0ff",
    "--far": "#27316a",
    "--near": "#0c1130",
    "--detail": "#1e2856",
    "--window": "#f3c969",
  },
}

/** Percentages across and down the sky. */
const STARS = [
  [4, 22], [9, 48], [13, 12], [19, 34], [24, 8], [29, 52], [33, 24], [38, 10],
  [43, 38], [49, 16], [54, 6], [59, 30], [63, 14], [68, 44], [72, 9], [77, 27],
  [82, 50], [86, 13], [91, 36], [96, 20],
] // prettier-ignore

/**
 * Mumbai under the sky of the current session. The sun, or the moon while the
 * market is closed, sits at `progress` (0 to 1) across it, and the clock tower
 * tells the time.
 */
export function MarketSkyline({
  state,
  progress,
  now,
  className,
}: {
  state: MarketStatus["state"]
  progress: number
  now: number
  className?: string
}) {
  const light = LIGHT[state]
  const isNight = light === "night"

  return (
    <div
      aria-hidden
      style={PALETTES[light]}
      className={cn(
        "relative overflow-hidden bg-linear-to-b from-(--sky-top) via-(--sky-middle) to-(--sky-bottom)",
        className
      )}
    >
      {isNight
        ? STARS.map(([left, top], index) => (
            <span
              key={left}
              style={{ left: `${left}%`, top: `${top}%` }}
              className={cn(
                "absolute rounded-full bg-white",
                index % 3 === 0 ? "size-0.5 opacity-90" : "size-px opacity-70"
              )}
            />
          ))
        : null}
      <div
        style={{
          left: `${progress * 100}%`,
          top: `${64 - 42 * Math.sin(Math.PI * progress)}%`,
        }}
        className="absolute"
      >
        <div className="relative -translate-1/2 transition-transform duration-1000 ease-out motion-safe:starting:translate-y-24">
          <div className="absolute top-1/2 left-1/2 size-40 -translate-1/2 rounded-full bg-radial from-(--orb) to-transparent to-70% opacity-35" />
          <div className="relative size-9 overflow-hidden rounded-full bg-(--orb)">
            {isNight ? (
              <>
                <span className="absolute top-2 left-2 size-2 rounded-full bg-[#c9cdec]" />
                <span className="absolute top-4 left-5 size-2.5 rounded-full bg-[#c9cdec]" />
                <span className="absolute top-6 left-2.5 size-1 rounded-full bg-[#c9cdec]" />
              </>
            ) : null}
          </div>
        </div>
      </div>
      <svg
        viewBox="0 0 900 180"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 size-full"
      >
        <City />
        <ClockHands minute={Math.floor(getMinuteOfDay(now))} />
      </svg>
    </div>
  )
}

const GROUND = 180

/** Left, width and height, standing on the ground. */
type Block = [x: number, width: number, height: number]

const FAR_BLOCKS: Block[] = [
  [0, 34, 62], [34, 22, 88], [330, 30, 70], [362, 20, 104], [384, 34, 78],
  [492, 26, 112], [520, 30, 84], [596, 24, 98], [622, 36, 66], [738, 26, 106],
  [766, 34, 82], [802, 22, 120], [826, 36, 74], [864, 36, 96],
] // prettier-ignore

const NEAR_BLOCKS: Block[] = [
  [0, 30, 40], [30, 26, 56], [318, 34, 50], [354, 28, 78], [384, 36, 58],
  [494, 32, 70], [598, 34, 46], [746, 32, 62], [780, 26, 88], [808, 40, 54],
  [850, 24, 76], [876, 24, 44],
] // prettier-ignore

/** Two columns of windows each, some of them dark. */
const WINDOWS = NEAR_BLOCKS.flatMap(([x, width, height], block) =>
  Array.from({ length: Math.floor((height - 14) / 10) }, (_, row) =>
    [0.25, 0.6].flatMap((column, index) =>
      (block * 7 + row * 5 + index * 3) % 4 === 0
        ? []
        : [{ x: x + width * column, y: GROUND - height + 8 + row * 10 }]
    )
  ).flat()
)

const CLOCK = { x: 562, y: 88 }

const City = memo(function City() {
  return (
    <>
      <g fill="var(--far)">
        {FAR_BLOCKS.map(([x, width, height]) => (
          <rect
            key={x}
            x={x}
            y={GROUND - height}
            width={width}
            height={height}
          />
        ))}
      </g>

      <SeaLink />

      <g fill="var(--near)">
        {NEAR_BLOCKS.map(([x, width, height]) => (
          <rect
            key={x}
            x={x}
            y={GROUND - height}
            width={width}
            height={height}
          />
        ))}
      </g>
      <g fill="var(--window)" opacity="0.8">
        {WINDOWS.map(({ x, y }) => (
          <rect key={`${x},${y}`} x={x} y={y} width="4" height="4" />
        ))}
      </g>

      <ExchangeTower />
      <ClockTower />
      <Gateway />
    </>
  )
})

/** The Bandra–Worli Sea Link. */
function SeaLink() {
  return (
    <g stroke="var(--near)" fill="none">
      {[130, 244].map((x) => (
        <g key={x}>
          <path
            d={`M${x - 9} ${GROUND}L${x} 62L${x + 9} ${GROUND}`}
            strokeWidth="4"
          />
          <path d={`M${x} 48V70`} strokeWidth="4" />
          <path
            d={[12, 24, 36, 48]
              .map(
                (reach, index) =>
                  `M${x - reach} 152L${x} ${92 - index * 10}L${x + reach} 152`
              )
              .join("")}
            strokeWidth="1"
          />
        </g>
      ))}
      <path d="M56 154H318" strokeWidth="5" />
      <path d="M72 154V180M186 154V180M300 154V180" strokeWidth="4" />
    </g>
  )
}

/** Phiroze Jeejeebhoy Towers on Dalal Street, home of the BSE. */
function ExchangeTower() {
  return (
    <g>
      <path d="M456 8V30" stroke="var(--near)" strokeWidth="2" />
      <path d="M426 180V38L440 28H472L486 38V180Z" fill="var(--near)" />
      {Array.from({ length: 15 }, (_, floor) => {
        const y = 44 + floor * 9
        return (
          <g key={floor}>
            <rect
              x="426"
              y={y + 5}
              width="60"
              height="1.5"
              fill="var(--detail)"
            />
            <path
              d={`M432 ${y + 2}H480`}
              stroke="var(--window)"
              strokeWidth="3"
              strokeDasharray={floor % 3 === 1 ? "6 3 15 12" : "15 3 6 3"}
              strokeDashoffset={floor * 7}
              opacity="0.85"
            />
          </g>
        )
      })}
    </g>
  )
}

/** Rajabai Clock Tower. The hands are drawn on top, as they move. */
function ClockTower() {
  const { x, y } = CLOCK
  return (
    <g fill="var(--near)">
      <path d={`M${x} 22L${x + 9} 56H${x - 9}Z`} />
      <rect x={x - 12} y="54" width="24" height="18" />
      <rect x={x - 17} y="70" width="34" height="38" />
      <rect x={x - 14} y="106" width="28" height="74" />
      <rect x={x - 24} y="142" width="48" height="38" />
      <path
        d={`M${x - 17} 70l3-9l3 9M${x + 11} 70l3-9l3 9M${x - 24} 142l4-11l4 11M${x + 16} 142l4-11l4 11`}
      />
      <path
        d={`M${x - 6} 70V62a2.5 2.5 0 0 1 5 0V70ZM${x + 1} 70V62a2.5 2.5 0 0 1 5 0V70ZM${x - 4} 136V120a4 4 0 0 1 8 0V136ZM${x - 16} 168V156a4 4 0 0 1 8 0V168ZM${x + 8} 168V156a4 4 0 0 1 8 0V168Z`}
        fill="var(--window)"
        opacity="0.85"
      />
      <circle cx={x} cy={y} r="14" fill="var(--detail)" />
      <circle cx={x} cy={y} r="12" fill="#fff6dc" />
    </g>
  )
}

function ClockHands({ minute }: { minute: number }) {
  const { x, y } = CLOCK
  return (
    <g stroke="#1b1b2f" strokeLinecap="round">
      <path
        d={`M${x} ${y}V${y - 6}`}
        strokeWidth="2.2"
        transform={`rotate(${(minute / 2) % 360} ${x} ${y})`}
      />
      <path
        d={`M${x} ${y}V${y - 9.5}`}
        strokeWidth="1.4"
        transform={`rotate(${(minute * 6) % 360} ${x} ${y})`}
      />
    </g>
  )
}

/** The Gateway of India. */
function Gateway() {
  return (
    <g fill="var(--near)">
      <path
        fillRule="evenodd"
        d="M642 180V128H738V180ZM677 180V154Q677 144 690 138Q703 144 703 154V180ZM652 180V160Q652 154 659 150Q666 154 666 160V180ZM714 180V160Q714 154 721 150Q728 154 728 160V180Z"
      />
      <rect x="638" y="124" width="104" height="5" />
      <rect x="668" y="114" width="44" height="12" />
      {[668, 712].map((x) => (
        <g key={x}>
          <rect x={x - 5} y="104" width="10" height="76" />
          <path d={`M${x - 6} 105a6 8 0 0 1 12 0Z`} />
          <path d={`M${x} 92V98`} stroke="var(--near)" strokeWidth="1.5" />
        </g>
      ))}
    </g>
  )
}
