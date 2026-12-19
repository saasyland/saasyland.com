import type { ComponentProps, JSX } from "react"

import { Link } from "@tanstack/react-router"

import { useHashScroll } from "~/src/hooks/use-hash-scroll"

import type { SiteEntry } from "~/src/data/navigation.constants"

import { followAttributes } from "~/src/lib/seo"

interface SiteEntryLinkProps extends Omit<ComponentProps<typeof Link>, "activeOptions" | "hash" | "to"> {
  readonly entry: SiteEntry
}

export const SiteEntryLink = ({ entry: { hash = "", to }, ...props }: SiteEntryLinkProps): JSX.Element => {
  const hashScroll = useHashScroll()

  return (
    <Link {...followAttributes(to)} {...hashScroll(to)} {...props} activeOptions={{ includeHash: hash.length > 0 }} hash={hash} to={to} />
  )
}
