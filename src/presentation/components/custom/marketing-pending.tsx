import type { JSX } from "react"

import { useMatches } from "@tanstack/react-router"

import { usePendingRoute } from "~/src/hooks/use-pending-route"

import { SITE_CONTENT_ID } from "~/src/presentation/theme/layout"

import { cn } from "~/src/lib/cn"

import { PageFrame } from "~/src/presentation/components/custom/page-frame"

export const MarketingPending = (): JSX.Element => {
  const isUnderHeader = useMatches({ select: (matches) => matches.some(({ staticData }) => staticData.underHeader === true) })
  const Page = usePendingRoute("/_site/_marketing")?.options.pendingComponent

  return (
    <>
      <PageFrame />
      <main className={cn("relative z-10", { "pt-header": !isUnderHeader, "pt-locale-banner": isUnderHeader })} id={SITE_CONTENT_ID}>
        {Page && <Page />}
      </main>
    </>
  )
}
