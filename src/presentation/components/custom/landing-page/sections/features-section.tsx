import type { JSX } from "react"

import { ArrowRight } from "lucide-react"
import { Link } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { FEATURE_CATALOGUE } from "~/src/data/feature-catalogue"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { REPOSITORY_FACTS } from "~/src/lib/repository-facts"

import { FeatureSources } from "~/src/presentation/components/custom/feature-sources"
import { HighlightGroup, HighlightItem } from "~/src/presentation/components/custom/highlight"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"

import { ROUTES } from "~/src/routes"

const GRID_DELAY_MS = 120

export const FeaturesSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.features")
  const catalogue = useTranslations("feature-catalogue.groups")

  return (
    <section className="relative border-t border-border" id={MARKETING_SECTION_IDS.FEATURES}>
      <div className="mx-auto w-full max-w-site px-6 py-24 md:px-10 md:py-32">
        <Reveal variant="heading">
          <h2 className="max-w-[16ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className="mt-5 max-w-2xl text-lead text-pretty text-muted-foreground">{t("lead")}</p>
        </Reveal>

        <Reveal className="mt-14 md:mt-20" delay={GRID_DELAY_MS}>
          <HighlightGroup
            className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 xl:grid-cols-4"
            element="ul"
            name="feature-group-highlight"
          >
            {FEATURE_CATALOGUE.map((group) => (
              <HighlightItem className="bg-background" contentClassName="h-full p-6 md:p-7" id={group.id} key={group.id}>
                <h3 className="text-title text-balance text-foreground">{catalogue(`${group.id}.title`)}</h3>
                <ul className="mt-4 flex flex-col gap-3.5 md:mt-5 md:gap-4">
                  {group.features
                    .filter(({ highlight }) => highlight)
                    .map((feature) => (
                      <li key={feature.id}>
                        <p className="text-body-sm text-pretty text-muted-foreground">
                          {catalogue(`${group.id}.features.${feature.id}`, REPOSITORY_FACTS)}
                        </p>
                        <FeatureSources className="mt-2" sources={feature.sources} />
                      </li>
                    ))}
                </ul>
              </HighlightItem>
            ))}
          </HighlightGroup>
        </Reveal>

        <Link
          className="group mt-10 inline-flex items-center gap-2 rounded-sm text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp outline-none hover:text-muted-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-4 data-focus-visible:outline-ring data-focus-visible:outline-solid"
          href={ROUTES.FEATURES}
        >
          {t("all")}
          <ArrowRight
            aria-hidden
            className="size-3.5 transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
            strokeWidth={2}
          />
        </Link>
      </div>
    </section>
  )
}
