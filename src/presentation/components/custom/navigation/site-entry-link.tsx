import type { ComponentProps, JSX } from "react"

import { Link } from "@tanstack/react-router"

import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"

import { useHashScroll } from "~/src/hooks/site/use-hash-scroll"

import { followAttributes } from "~/src/lib/seo/seo"

import { SiteEntryLabel } from "~/src/presentation/components/custom/navigation/site-entry-label"

interface SiteEntryLinkProps extends Omit<ComponentProps<typeof Link>, "activeOptions" | "hash" | "to"> {
  readonly entry: SiteNavigation["link"]
}

export const SiteEntryLink = ({ children, entry, ...props }: SiteEntryLinkProps): JSX.Element => {
  const hashScroll = useHashScroll()

  const { hash, to } = entry

  return (
    <Link
      {...followAttributes(to)}
      {...hashScroll(to)}
      {...props}
      {...(hash && { hash })}
      activeOptions={{ includeHash: Boolean(hash) }}
      to={to}
    >
      {(state) => (
        <>
          <SiteEntryLabel entry={entry} />
          {typeof children === "function" ? children(state) : children}
        </>
      )}
    </Link>
  )
}
