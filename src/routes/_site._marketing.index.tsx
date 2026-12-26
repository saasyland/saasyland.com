import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { MotionProvider } from "~/src/providers/motion-provider"

import { loadPageMetadata } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { SITE_STRUCTURED_DATA } from "~/src/modules/_core/constants/seo"

import { LANDING_NAMESPACE, LANDING_NAMESPACES } from "~/src/data/landing"

import { preloadLandingSections } from "~/src/lib/landing/landing-sections"
import { pageHead } from "~/src/lib/seo/seo"

import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"
import { HomePending } from "~/src/presentation/components/custom/landing-page/home-pending"
import { LandingSections } from "~/src/presentation/components/custom/landing-page/landing-sections"

import { ROUTES } from "~/src/routes"

const LandingPage = (): JSX.Element => (
  <MotionProvider>
    <StructuredData data={SITE_STRUCTURED_DATA} />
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
