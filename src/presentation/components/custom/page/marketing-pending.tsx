import type { JSX } from "react"

import { useMatches } from "@tanstack/react-router"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { SITE_CONTENT_ID } from "~/src/modules/_core/constants/element-ids"

import { PageFrame } from "~/src/presentation/components/custom/page/page-frame"
import { PagePending } from "~/src/presentation/components/custom/page/page-pending"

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
