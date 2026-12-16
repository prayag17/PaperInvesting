import NextLink from "next/link"

import { LinkNavigationBar } from "./progress-bar"

/** A link that shows when the page it leads to takes a while. */
export default function Link({
  children,
  ...props
}: React.ComponentProps<typeof NextLink>) {
  return (
    <NextLink {...props}>
      {children}
      <LinkNavigationBar />
    </NextLink>
  )
}
