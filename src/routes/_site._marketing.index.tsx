import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { createFormatter } from "use-intl"

import { MotionProvider } from "~/src/providers/motion-provider"

import { loadPageMetadata } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { LANDING_NAMESPACE, LANDING_NAMESPACES } from "~/src/data/landing"
import { TIER_PRICES } from "~/src/data/license"

import { REPOSITORY_FACTS } from "~/src/lib/repository-facts"
import { SITE_STRUCTURED_DATA_HTML, pageHead } from "~/src/lib/seo"

import { HomePending } from "~/src/presentation/components/custom/core-pending"
import { LandingSections, preloadLandingSections } from "~/src/presentation/components/custom/landing-page/sections/landing-sections"

import { ROUTES } from "~/src/routes"

const LandingPage = (): JSX.Element => (
  <MotionProvider>
    <script dangerouslySetInnerHTML={SITE_STRUCTURED_DATA_HTML} type="application/ld+json" />
    <LandingSections />
  </MotionProvider>
)

export const Route = createFileRoute("/_site/_marketing/")({
  component: LandingPage,
  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const values = {
      coverageThreshold: REPOSITORY_FACTS.coverageThreshold,
      languages: REPOSITORY_FACTS.languages,
      price: createFormatter({ locale }).number(TIER_PRICES[LICENSE_TIER.CORE], CURRENCY_FORMAT),
    }
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: LANDING_NAMESPACE, values }),
      preloadLandingSections({ locale, queryClient: context.queryClient }),
    ])
    return { locale, metadata }
  },
  head: pageHead(ROUTES.HOME),
  pendingComponent: HomePending,
  staticData: { namespaces: LANDING_NAMESPACES, underHeader: true },
})
