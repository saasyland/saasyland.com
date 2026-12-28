import type { JSX } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { FEATURE_CATALOGUE } from "~/src/modules/_core/constants/feature-catalogue"

import { FeatureLegend } from "~/src/presentation/components/custom/features/feature-legend"
import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { FeatureGroupCard } from "~/src/presentation/components/custom/landing-page/feature-group-card"
import { Reveal } from "~/src/presentation/components/custom/landing-page/reveal"
import { RouterLink } from "~/src/presentation/components/custom/navigation/router-link"

import { SECTION_CLASSES } from "~/src/presentation/styles/classes/page"

import { ROUTES } from "~/src/routes"

export const FeaturesSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.features")

  return (
    <section className="relative border-t border-border" id={ELEMENT_IDS.MARKETING_SECTION.FEATURES}>
      <div className={SECTION_CLASSES.CONTAINER}>
        <Reveal variant="heading">
          <h2 className="max-w-[16ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className={SECTION_CLASSES.LEAD}>{t("lead")}</p>
        </Reveal>

        <Reveal className="mt-12 [--rise-delay:120ms] md:mt-16">
          <FeatureLegend className="mb-4 lg:ms-auto" />
          <HighlightGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6" element="ul" name="feature-group-highlight">
            {FEATURE_CATALOGUE.map((group) => (
              <FeatureGroupCard group={group} key={group.id} />
            ))}
          </HighlightGroup>
        </Reveal>

        <RouterLink
          className="group mt-10 inline-flex items-center gap-2 rounded-sm text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp outline-none hover:text-muted-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-4 data-focus-visible:outline-ring data-focus-visible:outline-solid"
          to={ROUTES.FEATURES}
        >
          {t("all")}
          <ArrowRight
            aria-hidden
            className="size-3.5 transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
            strokeWidth={2}
          />
        </RouterLink>
      </div>
    </section>
  )
}
