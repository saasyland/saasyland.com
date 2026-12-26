import type { JSX } from "react"

import { Outlet, createFileRoute, useMatches } from "@tanstack/react-router"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { SITE_CONTENT_ID } from "~/src/modules/_core/constants/element-ids"

import { Footer } from "~/src/presentation/components/custom/navigation/footer"
import { MarketingPending } from "~/src/presentation/components/custom/page/marketing-pending"
import { PageFrame } from "~/src/presentation/components/custom/page/page-frame"

const MarketingLayout = (): JSX.Element => {
  const isUnderHeader = useMatches({ select: (matches) => matches.some(({ staticData }) => staticData.underHeader === true) })

  return (
    <>
      <PageFrame />
      <main className={cn("relative z-10", { "pt-header": !isUnderHeader, "pt-locale-banner": isUnderHeader })} id={SITE_CONTENT_ID}>
        <Outlet />
      </main>
      <Footer />
    </>
  )
}

const NAMESPACES = ["auth.validations", "dates", "withdrawal.validations"] as const

export const Route = createFileRoute("/_site/_marketing")({
  component: MarketingLayout,
  loader: ({ context }) => preloadNamespaces({ locale: getCurrentLocale(), namespaces: NAMESPACES, queryClient: context.queryClient }),
  pendingComponent: MarketingPending,
  staticData: { dark: true, namespaces: NAMESPACES },
})
