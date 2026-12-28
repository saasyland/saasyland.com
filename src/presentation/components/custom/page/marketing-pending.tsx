import type { JSX } from "react"

import { useMatches } from "@tanstack/react-router"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { PageFrame } from "~/src/presentation/components/custom/page/page-frame"
import { PagePending } from "~/src/presentation/components/custom/page/page-pending"

import { ROUTE_IDS } from "~/src/routes"

export const MarketingPending = (): JSX.Element => {
  const isUnderHeader = useMatches({ select: (matches) => matches.some(({ staticData }) => staticData.underHeader === true) })

  return (
    <>
      <PageFrame />
      <main
        className={cn("relative z-10", { "pt-header": !isUnderHeader, "pt-locale-banner": isUnderHeader })}
        id={ELEMENT_IDS.SITE_CONTENT}
      >
        <PagePending layout={ROUTE_IDS.MARKETING} />
      </main>
    </>
  )
}
