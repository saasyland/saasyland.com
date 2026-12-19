import type { JSX, ReactNode } from "react"

import { ArrowRight } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { useSectionLink } from "~/src/hooks/use-section-link"

import { AUTH_COST_PER_USER, FIRST_REVENUE_MILESTONE } from "~/src/data/marketing"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { SECTION_CLASSES } from "~/src/presentation/theme/layout"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"
import { PRICE_TAGS } from "~/src/presentation/components/custom/pricing"

import { ROUTES } from "~/src/routes"

const OPTIONS = ["free", "weekend", "heavyweights"] as const

const DIMENSIONS = ["model", "coverage", "designer", "mau", "course", "license"] as const

const TABLE_DELAY_MS = 100

export const CompareSection = ({ children }: { readonly children?: ReactNode }): JSX.Element => {
  const t = useTranslations("pages.landing.compare")
  const format = useFormatter()
  const pricing = useSectionLink({ hash: MARKETING_SECTION_IDS.PRICING, to: ROUTES.HOME })

  return (
    <section className="relative border-t border-border">
      <div className={SECTION_CLASSES.CONTAINER}>
        <Reveal variant="heading">
          <h2 className="max-w-[16ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className={SECTION_CLASSES.LEAD}>{t("description")}</p>
        </Reveal>

        <Reveal className="mt-14 md:mt-20" delay={TABLE_DELAY_MS}>
          <HighlightGroup className="-mx-4 divide-y divide-border border-y border-border" element="dl" name="compare-options-highlight">
            {OPTIONS.map((id) => (
              <HighlightItem className="grid gap-x-10 px-4 py-6 md:grid-cols-[15rem_1fr] md:items-baseline" id={id} key={id}>
                <dt className="text-title text-foreground">{t(`options.${id}.title`)}</dt>
                <dd className="mt-2 max-w-[62ch] text-body text-pretty text-muted-foreground md:mt-0">
                  {t(`options.${id}.body`, { firstRevenue: format.number(FIRST_REVENUE_MILESTONE, CURRENCY_FORMAT) })}
                </dd>
              </HighlightItem>
            ))}
          </HighlightGroup>

          <div className="relative -mx-4 mt-14 border-y border-border md:mt-16">
            <div aria-hidden className="absolute inset-y-0 right-0 hidden w-[calc((100%-1rem)/3.1)] bg-card md:block" />
            <div className="relative hidden border-b border-border pl-4 md:grid md:grid-cols-[1.1fr_1fr_1fr]">
              <span />
              <span className="py-3 text-label text-muted-foreground uppercase">{t("columns.market")}</span>{" "}
              <span className="px-5 py-3 text-label text-foreground uppercase">{t("columns.saasyland")}</span>
            </div>

            <HighlightGroup className="divide-y divide-border" element="dl" name="compare-rows-highlight">
              {DIMENSIONS.map((id) => (
                <HighlightItem
                  className="grid gap-y-2 px-4 py-5 md:grid-cols-[1.1fr_1fr_1fr] md:items-baseline md:gap-x-0 md:py-0 md:pr-0"
                  id={id}
                  key={id}
                >
                  <dt className="text-body-sm font-medium text-foreground md:py-4 md:pr-6">{t(`dimensions.${id}.label`)}</dt>
                  <dd className="text-body-sm text-pretty text-muted-foreground md:py-4 md:pr-6">
                    <span className="mr-1 text-label text-muted-foreground uppercase md:hidden">{t("columns.market")}</span>{" "}
                    {t(`dimensions.${id}.market`)}
                  </dd>
                  <dd className="text-body-sm text-pretty text-foreground md:px-5 md:py-4">
                    <span className="mr-1 text-label text-muted-foreground uppercase md:hidden">{t("columns.saasyland")}</span>{" "}
                    {t.rich(`dimensions.${id}.ours`, {
                      ...PRICE_TAGS,
                      ...REPOSITORY_FACTS,
                      authCost: format.number(AUTH_COST_PER_USER, CURRENCY_FORMAT),
                    })}
                  </dd>
                </HighlightItem>
              ))}
            </HighlightGroup>
          </div>

          <div className="mt-14 grid gap-x-16 gap-y-10 md:mt-16 md:grid-cols-2 md:items-start">
            <p className="text-statement text-pretty text-foreground">{t("close")}</p>
            <div className="rounded-lg border border-border bg-card p-7 md:p-8">
              <h3 className="text-title text-foreground">{t("notFor.title")}</h3>
              <p className="mt-3 text-body text-pretty text-muted-foreground">{t("notFor.body")}</p>
            </div>
          </div>

          {children}

          <a
            {...pricing}
            className="group mt-12 inline-flex items-center gap-2 rounded-sm text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          >
            {t("cta")}
            <ArrowRight
              aria-hidden
              className="size-3.5 transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
              strokeWidth={2}
            />
          </a>
        </Reveal>
      </div>
    </section>
  )
}
