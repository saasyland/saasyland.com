import type { JSX } from "react"

import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CreditCard,
  KeyRound,
  Languages,
  LayoutDashboard,
  type LucideIcon,
  ShieldCheck,
  UserRound,
} from "lucide-react"
import { Link } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { FEATURE_CATALOGUE, FEATURE_GROUP, type FeatureGroup } from "~/src/data/feature-catalogue"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { REPOSITORY_FACTS } from "~/src/lib/repository-facts"

import { FeatureCheck, FeatureLegend } from "~/src/presentation/components/custom/feature-check"
import { HighlightGroup, HighlightItem } from "~/src/presentation/components/custom/highlight"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"

import { ROUTES } from "~/src/routes"

const GRID_DELAY_MS = 120

const GROUP_ICONS: Record<FeatureGroup, LucideIcon> = {
  [FEATURE_GROUP.ACCOUNTS]: KeyRound,
  [FEATURE_GROUP.ADMIN]: LayoutDashboard,
  [FEATURE_GROUP.COMPLIANCE]: ShieldCheck,
  [FEATURE_GROUP.CONTENT]: BookOpen,
  [FEATURE_GROUP.LANGUAGES]: Languages,
  [FEATURE_GROUP.PAYMENTS]: CreditCard,
  [FEATURE_GROUP.QUALITY]: BadgeCheck,
  [FEATURE_GROUP.WORKSPACE]: UserRound,
}

export const FeaturesSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.features")
  const catalogue = useTranslations("feature-catalogue.groups")

  return (
    <section className="relative border-t border-border" id={MARKETING_SECTION_IDS.FEATURES}>
      <div className="mx-auto w-full max-w-site px-6 py-24 md:px-10 md:py-32">
        <Reveal variant="heading">
          <h2 className="max-w-[16ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className="mt-5 max-w-2xl text-lead text-pretty text-muted-foreground">{t("lead")}</p>
          <FeatureLegend className="mt-6" />
        </Reveal>

        <Reveal className="mt-12 md:mt-16" delay={GRID_DELAY_MS}>
          <HighlightGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" element="ul" name="feature-group-highlight">
            {FEATURE_CATALOGUE.map((group) => {
              const Icon = GROUP_ICONS[group.id]

              return (
                <HighlightItem
                  className="overflow-hidden rounded-lg border border-border bg-card"
                  contentClassName="h-full p-6 md:p-7"
                  id={group.id}
                  key={group.id}
                >
                  <span
                    aria-hidden
                    className="flex size-9 items-center justify-center rounded-md border border-border bg-background text-ring"
                  >
                    <Icon className="size-4" strokeWidth={2} />
                  </span>
                  <h3 className="mt-5 text-title text-balance text-foreground">{catalogue(`${group.id}.title`)}</h3>
                  <ul className="mt-4 flex flex-col gap-3">
                    {group.features
                      .filter(({ highlight }) => highlight)
                      .map((feature) => (
                        <FeatureCheck className="text-body-sm text-pretty text-muted-foreground" key={feature.id} sources={feature.sources}>
                          {catalogue(`${group.id}.features.${feature.id}`, REPOSITORY_FACTS)}
                        </FeatureCheck>
                      ))}
                  </ul>
                </HighlightItem>
              )
            })}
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
