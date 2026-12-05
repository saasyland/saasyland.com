import type { JSX } from "react"

import { Link, createFileRoute } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { Link as AriaLink } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { CTA_CLASSES } from "~/src/data/cta"
import { FEATURE_CATALOGUE, FEATURE_SOURCE, FEATURE_SOURCES } from "~/src/data/feature-catalogue"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { REPOSITORY_FACTS } from "~/src/lib/repository-facts"
import { pageHead } from "~/src/lib/seo"

import { ContentPage } from "~/src/presentation/components/custom/content-page"
import { FeatureSources } from "~/src/presentation/components/custom/feature-sources"
import { FeaturesPending } from "~/src/presentation/components/custom/features-pending"

import { ROUTES } from "~/src/routes"

const FeaturesPage = (): JSX.Element => {
  const t = useTranslations("pages.features")
  const catalogue = useTranslations("feature-catalogue.groups")
  const sources = useTranslations("feature-catalogue.sources")
  const navigation = useTranslations("navigation.license.footer")

  const values = { ...REPOSITORY_FACTS, withdrawal: navigation("withdrawal") }

  return (
    <ContentPage lead={t("lead")} title={t("title")}>
      <dl className="mt-10 grid max-w-3xl gap-4 sm:grid-cols-2">
        {FEATURE_SOURCES.map((source) => (
          <div className="flex flex-col gap-2" key={source}>
            <dt>
              <FeatureSources sources={[source]} />
            </dt>
            <dd className="text-body-sm text-pretty text-muted-foreground">{t(`legend.${source}`)}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-16 flex flex-col gap-16 md:mt-20 md:gap-20">
        {FEATURE_CATALOGUE.map((group) => (
          <section aria-labelledby={`features-${group.id}`} className="grid gap-x-16 gap-y-8 lg:grid-cols-[16rem_1fr]" key={group.id}>
            <h2
              className="text-headline-support text-balance text-foreground lg:sticky lg:top-24 lg:self-start"
              id={`features-${group.id}`}
            >
              {catalogue(`${group.id}.title`)}
            </h2>
            <ul className="grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-2 md:[&>li:last-child:nth-child(odd)]:col-span-2">
              {group.features.map((feature) => (
                <li className="flex flex-col bg-background p-6 md:p-7" key={feature.id}>
                  <h3 className="text-title text-balance text-foreground">
                    <AriaLink
                      className="group rounded-sm outline-none hover:underline hover:underline-offset-4 data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"
                      href={feature.docs}
                    >
                      {catalogue(`${group.id}.features.${feature.id}`, REPOSITORY_FACTS)}
                      <ArrowRight
                        aria-hidden
                        className="ml-1.5 inline-block size-3.5 align-[-0.125em] text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
                        strokeWidth={2}
                      />
                    </AriaLink>
                  </h3>
                  <p className="mt-2.5 text-body-sm text-pretty text-muted-foreground">{t(`features.${feature.id}`, values)}</p>
                  <FeatureSources className="mt-auto pt-5" sources={feature.sources} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-20 rounded-lg border border-border bg-card p-8 md:mt-24 md:p-12">
        <h2 className="max-w-[24ch] text-headline-support text-balance text-foreground">{t("cta.title")}</h2>
        <p className="mt-4 max-w-2xl text-body text-pretty text-muted-foreground">{t("cta.body", { cli: sources(FEATURE_SOURCE.CLI) })}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-4">
          <Link className={CTA_CLASSES.PRIMARY} hash={MARKETING_SECTION_IDS.PRICING} to={ROUTES.HOME}>
            {t("cta.pricing")}
          </Link>
          <AriaLink className={CTA_CLASSES.SECONDARY} href={ROUTES.DOCS.PROJECT.ROADMAP}>
            {t("cta.roadmap")}
            <ArrowRight
              aria-hidden
              className="size-3.5 text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
              strokeWidth={2}
            />
          </AriaLink>
        </div>
      </div>
    </ContentPage>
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
