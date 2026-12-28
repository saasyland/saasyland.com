import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { MotionProvider } from "~/src/providers/motion-provider"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { SEO } from "~/src/modules/_core/constants/seo"

import { preloadLandingSections } from "~/src/lib/landing/landing-sections"
import { pageHead } from "~/src/lib/seo/page-head"

import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"
import { HomePending } from "~/src/presentation/components/custom/landing-page/home-pending"
import { LandingSections } from "~/src/presentation/components/custom/landing-page/landing-sections"

const LandingPage = (): JSX.Element => (
  <MotionProvider>
    <StructuredData data={SEO.SITE_STRUCTURED_DATA} />
    <LandingSections />
  </MotionProvider>
)

const { coverageThreshold, languages } = REPOSITORY_FACTS

export const Route = createFileRoute("/_site/_marketing/")({
  component: LandingPage,

  loader: async ({ context }) => {
    await preloadLandingSections({ locale: getCurrentLocale(), queryClient: context.queryClient })

    return { metadata: { values: { coverageThreshold, languages } } }
  },

  head: pageHead,
  pendingComponent: HomePending,
  staticData: { namespace: NAMESPACES.PAGES.LANDING.INDEX, sharedNamespaces: I18N.LANDING_NAMESPACES, underHeader: true },
})
