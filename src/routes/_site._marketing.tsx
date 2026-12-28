import type { JSX } from "react"

import { Outlet, createFileRoute, useMatches } from "@tanstack/react-router"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { Footer } from "~/src/presentation/components/custom/navigation/footer"
import { MarketingPending } from "~/src/presentation/components/custom/page/marketing-pending"
import { PageFrame } from "~/src/presentation/components/custom/page/page-frame"

const MarketingLayout = (): JSX.Element => {
  const isUnderHeader = useMatches({ select: (matches) => matches.some(({ staticData }) => staticData.underHeader === true) })

  return (
    <>
      <PageFrame />
      <main
        className={cn("relative z-10", { "pt-header": !isUnderHeader, "pt-locale-banner": isUnderHeader })}
        id={ELEMENT_IDS.SITE_CONTENT}
      >
        <Outlet />
      </main>
      <Footer />
    </>
  )
}

export const Route = createFileRoute("/_site/_marketing")({
  component: MarketingLayout,
  pendingComponent: MarketingPending,
  staticData: { dark: true, sharedNamespaces: [NAMESPACES.AUTH.VALIDATIONS, NAMESPACES.WITHDRAWAL.VALIDATIONS] },
})
