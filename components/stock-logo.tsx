import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getLogoSrc, getTicker } from "@/lib/market/symbol"
import { cn } from "@/lib/utils"

/**
 * A company's logo, or the first letters of its ticker if there isn't one. Only
 * decorative, so always show the name next to it.
 */
export function StockLogo({
  symbol,
  className,
}: {
  symbol: string
  className?: string
}) {
  return (
    <Avatar
      aria-hidden
      size="lg"
      className={cn("rounded-none after:rounded-none", className)}
    >
      {/* Many logos are dark on transparent, so they need a light tile. */}
      <AvatarImage
        src={getLogoSrc(symbol)}
        alt=""
        className="rounded-none bg-logo object-contain p-0.5"
      />
      <AvatarFallback className="rounded-none">
        {getTicker(symbol).slice(0, 2)}
      </AvatarFallback>
    </Avatar>
  )
}
