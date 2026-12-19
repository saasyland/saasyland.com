import type { ComponentProps, JSX } from "react"

import { Link } from "@tanstack/react-router"

import { useHashScroll } from "~/src/hooks/use-hash-scroll"

import type { SiteEntry } from "~/src/data/navigation.constants"

import { followAttributes } from "~/src/lib/seo"

import { SiteEntryLabel } from "~/src/presentation/components/custom/navigation/site-entry-label"

interface SiteEntryLinkProps extends Omit<ComponentProps<typeof Link>, "activeOptions" | "hash" | "to"> {
  readonly entry: SiteEntry
}

export const SiteEntryLink = ({ children, entry, ...props }: SiteEntryLinkProps): JSX.Element => {
  const hashScroll = useHashScroll()

  const { hash = "", to } = entry

  return (
    <Link {...followAttributes(to)} {...hashScroll(to)} {...props} activeOptions={{ includeHash: hash.length > 0 }} hash={hash} to={to}>
      {(state) => (
        <>
          <SiteEntryLabel entry={entry} />
          {typeof children === "function" ? children(state) : children}
        </>
      )}
    </Link>
  )
}
