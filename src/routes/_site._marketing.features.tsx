import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { FEATURE_CATALOGUE } from "~/src/modules/_core/constants/feature-catalogue"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { docsPageLink } from "~/src/lib/docs/docs-link"
import { pageHead } from "~/src/lib/seo/page-head"

import { WebPageStructuredData } from "~/src/presentation/components/custom/document/web-page-structured-data"
import { FeatureCatalogueGroup } from "~/src/presentation/components/custom/features/feature-catalogue-group"
import { FeatureLegend } from "~/src/presentation/components/custom/features/feature-legend"
import { FeaturesPending } from "~/src/presentation/components/custom/features/features-pending"
import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"
import { RouterLink } from "~/src/presentation/components/custom/navigation/router-link"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

import { ctaVariants } from "~/src/presentation/styles/classes/cta"

import { ROUTES } from "~/src/routes"

const FeaturesPage = (): JSX.Element => {
  const t = useTranslations()

  return (
    <>
      <WebPageStructuredData
        breadcrumb={t("pages.features.breadcrumb")}
        description={t("pages.features.metadata.description", REPOSITORY_FACTS)}
        title={t("pages.features.metadata.title")}
      />
      <ContentPage lead={t("pages.features.lead")} title={t("pages.features.title")}>
        <FeatureLegend className="mt-8" />

        <div className="mt-16 flex flex-col gap-16 md:mt-20 md:gap-20">
          {FEATURE_CATALOGUE.map((group) => (
            <FeatureCatalogueGroup group={group} key={group.id} />
          ))}
        </div>

        <div className="mt-20 rounded-lg border border-border bg-card p-8 md:mt-24 md:p-12">
          <h2 className="max-w-[24ch] text-headline-support text-balance text-foreground">{t("pages.features.cta.title")}</h2>
          <p className="mt-4 max-w-2xl text-body text-pretty text-muted-foreground">{t("pages.features.cta.body")}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-4">
            <CtaLink variant="primary" hash={ELEMENT_IDS.MARKETING_SECTION.PRICING} to={ROUTES.HOME}>
              {t("pages.features.cta.pricing")}
            </CtaLink>
            <RouterLink className={ctaVariants({ variant: "secondary" })} {...docsPageLink(ROUTES.DOCS.PROJECT.ROADMAP)}>
              {t("pages.features.cta.roadmap")}
              <ArrowRight
                aria-hidden
                className="size-3.5 text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
                strokeWidth={2}
              />
            </RouterLink>
          </div>
        </div>
      </ContentPage>
    </>
  )
}

export const Route = createFileRoute("/_site/_marketing/features")({
  component: FeaturesPage,

  loader: () => ({ metadata: { values: { languages: REPOSITORY_FACTS.languages } } }),

  head: pageHead,
  pendingComponent: FeaturesPending,
  staticData: { namespace: NAMESPACES.PAGES.FEATURES, sharedNamespaces: [NAMESPACES.FEATURE_CATALOGUE] },
})
