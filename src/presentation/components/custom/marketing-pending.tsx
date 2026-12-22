import type { JSX } from "react"

import { useMatches } from "@tanstack/react-router"

import { SITE_CONTENT_ID } from "~/src/modules/_core/constants/element-ids"

import { cn } from "~/src/lib/cn"

import { PageFrame } from "~/src/presentation/components/custom/page-frame"
import { PagePending } from "~/src/presentation/components/custom/page-pending"

export const MarketingPending = (): JSX.Element => {
  const isUnderHeader = useMatches({ select: (matches) => matches.some(({ staticData }) => staticData.underHeader === true) })

  return (
    <>
      <PageFrame />
      <main className={cn("relative z-10", { "pt-header": !isUnderHeader, "pt-locale-banner": isUnderHeader })} id={SITE_CONTENT_ID}>
        <PagePending layout="/_site/_marketing" />
      </main>
    </>
  )
}
