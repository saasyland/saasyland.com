import type { JSX } from "react"

import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CreditCard,
  KeyRound,
  Languages,
  LayoutDashboard,
  LockKeyhole,
  type LucideIcon,
  MonitorPlay,
  Search,
  ShieldCheck,
  TableProperties,
  TrendingUp,
  UserRound,
} from "lucide-react"
import { useTranslations } from "use-intl/react"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { FEATURE_CATALOGUE, FEATURE_GROUP, FEATURE_GROUP_ANCHOR_PREFIX, type FeatureGroup } from "~/src/data/feature-catalogue"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { SECTION_CLASSES } from "~/src/presentation/theme/layout"

import { cn } from "~/src/lib/cn"

import { FeatureCheck } from "~/src/presentation/components/custom/features/feature-check"
import { FeatureLegend } from "~/src/presentation/components/custom/features/feature-legend"
import { FeatureNotOpen } from "~/src/presentation/components/custom/features/feature-not-open"
import { HighlightContent } from "~/src/presentation/components/custom/highlight/highlight-content"
import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"
import { RouterLink } from "~/src/presentation/components/custom/router-link"

import { ROUTES } from "~/src/routes"

const GRID_DELAY_MS = 120

const CARD_HIGHLIGHTS = 4

const GROUP_ICONS: Record<FeatureGroup, LucideIcon> = {
  [FEATURE_GROUP.ACCOUNTS]: LockKeyhole,
  [FEATURE_GROUP.ADMIN]: LayoutDashboard,
  [FEATURE_GROUP.COMPLIANCE]: ShieldCheck,
  [FEATURE_GROUP.CONTENT]: BookOpen,
  [FEATURE_GROUP.COURSES]: MonitorPlay,
  [FEATURE_GROUP.EDITORS]: TableProperties,
  [FEATURE_GROUP.GROWTH]: TrendingUp,
  [FEATURE_GROUP.LANGUAGES]: Languages,
  [FEATURE_GROUP.LICENCES]: KeyRound,
  [FEATURE_GROUP.PAYMENTS]: CreditCard,
  [FEATURE_GROUP.QUALITY]: BadgeCheck,
  [FEATURE_GROUP.SEO]: Search,
  [FEATURE_GROUP.WORKSPACE]: UserRound,
}

export const FeaturesSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.features")
  const catalogue = useTranslations("feature-catalogue.groups")

  return (
    <section className="relative border-t border-border" id={MARKETING_SECTION_IDS.FEATURES}>
      <div className={SECTION_CLASSES.CONTAINER}>
        <Reveal variant="heading">
          <h2 className="max-w-[16ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className={SECTION_CLASSES.LEAD}>{t("lead")}</p>
        </Reveal>

        <Reveal className="mt-12 md:mt-16" delay={GRID_DELAY_MS}>
          <FeatureLegend className="mb-4 lg:ms-auto" />
          <HighlightGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6" element="ul" name="feature-group-highlight">
            {FEATURE_CATALOGUE.map((group) => {
              const Icon = GROUP_ICONS[group.id]
              const highlights = group.features.filter(({ highlight }) => highlight)
              const isWide = highlights.length > CARD_HIGHLIGHTS

              return (
                <HighlightItem
                  className={cn("group rounded-lg border border-border bg-muted/30 lg:col-span-2", {
                    "sm:col-span-2 lg:col-span-4": isWide,
                  })}
                  id={group.id}
                  key={group.id}
                >
                  <HighlightContent className="h-full overflow-hidden rounded-[inherit] p-6 md:p-7">
                    <Icon
                      aria-hidden
                      className="pointer-events-none absolute -right-6 -bottom-6 -z-10 size-40 text-foreground/4 transition-[color,rotate,scale] duration-700 ease-out group-hover:scale-110 group-hover:rotate-12 group-hover:text-foreground/7 motion-reduce:transition-none"
                      strokeWidth={1.5}
                    />
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden
                        className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-background text-ring"
                      >
                        <Icon className="size-4" strokeWidth={2} />
                      </span>
                      <h3 className="text-title text-balance text-foreground">
                        <RouterLink
                          className="rounded-sm outline-none after:absolute after:inset-0 data-focus-visible:outline-2 data-focus-visible:outline-offset-4 data-focus-visible:outline-ring data-focus-visible:outline-solid"
                          hash={`${FEATURE_GROUP_ANCHOR_PREFIX}${group.id}`}
                          to={ROUTES.FEATURES}
                        >
                          {catalogue(`${group.id}.title`)}
                        </RouterLink>
                      </h3>
                    </div>
                    <ul className={cn("mt-5 grid gap-3", { "sm:grid-cols-2 sm:gap-x-8": isWide })}>
                      {highlights.map((feature) => (
                        <FeatureCheck className="text-body-sm text-pretty text-muted-foreground" key={feature.id} sources={feature.sources}>
                          {catalogue(`${group.id}.features.${feature.id}`, REPOSITORY_FACTS)}
                          <FeatureNotOpen status={feature.status} />
                        </FeatureCheck>
                      ))}
                    </ul>
                  </HighlightContent>
                </HighlightItem>
              )
            })}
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
