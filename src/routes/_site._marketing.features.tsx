import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { FEATURE_CATALOGUE, FEATURE_GROUP_ANCHOR_PREFIX } from "~/src/data/feature-catalogue"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { docsPageLink } from "~/src/lib/docs-link"
import { buildWebPageStructuredData, pageHead } from "~/src/lib/seo"

import { ContentPage } from "~/src/presentation/components/custom/content-page"
import { CtaLink, ctaVariants } from "~/src/presentation/components/custom/cta-link"
import { FeatureCheck } from "~/src/presentation/components/custom/features/feature-check"
import { FeatureLegend } from "~/src/presentation/components/custom/features/feature-legend"
import { FeatureNotOpen } from "~/src/presentation/components/custom/features/feature-not-open"
import { FeaturesPending } from "~/src/presentation/components/custom/features/features-pending"
import { RouterLink } from "~/src/presentation/components/custom/router-link"
import { StructuredData } from "~/src/presentation/components/custom/structured-data"

import { ROUTES } from "~/src/routes"

const FeaturesPage = (): JSX.Element => {
  const t = useTranslations()

  const values = { ...REPOSITORY_FACTS, withdrawal: t("navigation.license.footer.withdrawal") }

  const structuredData = buildWebPageStructuredData({
    breadcrumb: t("pages.features.breadcrumb"),
    description: t("pages.features.metadata.description", { languages: REPOSITORY_FACTS.languages }),
    locale: getCurrentLocale(),
    pathname: ROUTES.FEATURES,
    title: t("pages.features.metadata.title"),
  })

  return (
    <>
      <StructuredData data={structuredData} />
      <ContentPage lead={t("pages.features.lead")} title={t("pages.features.title")}>
        <FeatureLegend className="mt-8" />

        <div className="mt-16 flex flex-col gap-16 md:mt-20 md:gap-20">
          {FEATURE_CATALOGUE.map((group) => (
            <section
              aria-labelledby={`${FEATURE_GROUP_ANCHOR_PREFIX}${group.id}`}
              className="grid gap-x-16 gap-y-8 lg:grid-cols-[16rem_1fr]"
              key={group.id}
            >
              <h2
                className="text-headline-support text-balance text-foreground lg:sticky lg:top-24 lg:self-start"
                id={`${FEATURE_GROUP_ANCHOR_PREFIX}${group.id}`}
              >
                {t(`feature-catalogue.groups.${group.id}.title`)}
              </h2>
              <ul className="grid gap-x-10 gap-y-7 rounded-lg border border-border bg-card p-6 md:grid-cols-2 md:p-8">
                {group.features.map((feature) => (
                  <FeatureCheck className="text-body" key={feature.id} sources={feature.sources}>
                    <h3 className="text-body font-medium text-balance text-foreground">
                      <RouterLink
                        className="group rounded-sm outline-none hover:underline hover:underline-offset-4 data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"
                        to={feature.docs}
                      >
                        {t(`feature-catalogue.groups.${group.id}.features.${feature.id}`, REPOSITORY_FACTS)}
                        <ArrowRight
                          aria-hidden
                          className="ml-1.5 inline-block size-3.5 align-[-0.125em] text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
                          strokeWidth={2}
                        />
                      </RouterLink>
                      <FeatureNotOpen status={feature.status} />
                    </h3>
                    <p className="mt-1.5 text-body-sm text-pretty text-muted-foreground">
                      {t(`pages.features.features.${feature.id}`, values)}
                    </p>
                  </FeatureCheck>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="mt-20 rounded-lg border border-border bg-card p-8 md:mt-24 md:p-12">
          <h2 className="max-w-[24ch] text-headline-support text-balance text-foreground">{t("pages.features.cta.title")}</h2>
          <p className="mt-4 max-w-2xl text-body text-pretty text-muted-foreground">{t("pages.features.cta.body")}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-4">
            <CtaLink variant="primary" hash={MARKETING_SECTION_IDS.PRICING} to={ROUTES.HOME}>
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

const NAMESPACE = "pages.features"
const NAMESPACES = [NAMESPACE, "feature-catalogue"] as const

export const Route = createFileRoute("/_site/_marketing/features")({
  component: FeaturesPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE, values: { languages: REPOSITORY_FACTS.languages } }),
      preloadNamespaces({ locale, namespaces: NAMESPACES, queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.FEATURES),
  pendingComponent: FeaturesPending,
  staticData: { namespaces: NAMESPACES },
})
