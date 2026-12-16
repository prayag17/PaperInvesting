import { cn } from "cn"

/** Still by itself. Wrap a group in `<Loading>` to animate it as one. */
function Skeleton({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="skeleton"
      className={cn("block bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }
