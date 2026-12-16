"use client"

import { useLinkStatus } from "next/link"

/*
 * Both bars wait a moment before they show, as most loads are over by then and
 * a flash would only distract.
 */

/** Along the top of its parent while newer data replaces what's shown. */
export function RefreshBar({ isActive }: { isActive: boolean }) {
  if (!isActive) return null
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 animate-in overflow-hidden bg-primary/20 delay-150 fill-mode-both fade-in"
    >
      <div className="h-full w-1/3 animate-refresh-bar bg-primary motion-reduce:w-full motion-reduce:animate-none" />
    </div>
  )
}

/** Along the top of the window while the next page is on its way. */
export function NavigationBar({ isActive }: { isActive: boolean }) {
  if (!isActive) return null
  return (
    <span
      role="progressbar"
      aria-label="Loading page"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.75 animate-in delay-150 fill-mode-both fade-in"
    >
      <span className="block h-full origin-left animate-navigation-bar bg-primary motion-reduce:animate-none" />
    </span>
  )
}

/** The bar for the link it's in. */
export function LinkNavigationBar() {
  return <NavigationBar isActive={useLinkStatus().pending} />
}
