import type { JSX, PropsWithChildren } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { LANDING } from "~/src/modules/_core/constants/landing"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useSectionLink } from "~/src/hooks/site/use-section-link"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"
import { ComparisonRow } from "~/src/presentation/components/custom/landing-page/comparison-row"
import { Reveal } from "~/src/presentation/components/custom/landing-page/reveal"

import { SECTION_CLASSES } from "~/src/presentation/styles/classes/page"

import { ROUTES } from "~/src/routes"

const OPTIONS = ["free", "weekend", "heavyweights"] as const

export const CompareSection = ({ children }: PropsWithChildren): JSX.Element => {
  const t = useTranslations("pages.landing.compare")
  const format = useFormat()
  const pricing = useSectionLink({ hash: ELEMENT_IDS.MARKETING_SECTION.PRICING, to: ROUTES.HOME })

  return (
    <section className="relative border-t border-border">
      <div className={SECTION_CLASSES.CONTAINER}>
        <Reveal variant="heading">
          <h2 className="max-w-[16ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className={SECTION_CLASSES.LEAD}>{t("description")}</p>
        </Reveal>

        <Reveal className="mt-14 [--rise-delay:100ms] md:mt-20">
          <HighlightGroup className="-mx-4 divide-y divide-border border-y border-border" element="dl" name="compare-options-highlight">
            {OPTIONS.map((id) => (
              <HighlightItem className="grid gap-x-10 px-4 py-6 md:grid-cols-[15rem_1fr] md:items-baseline" id={id} key={id}>
                <dt className="text-title text-foreground">{t(`options.${id}.title`)}</dt>
                <dd className="mt-2 max-w-[62ch] text-body text-pretty text-muted-foreground md:mt-0">
                  {t(`options.${id}.body`, {
                    firstRevenue: format.currency({ amount: LANDING.FIRST_REVENUE_MILESTONE, format: I18N.FORMATS.number.price }),
                  })}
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
              {LANDING.COMPARISON_DIMENSIONS.map((id) => (
                <ComparisonRow dimension={id} key={id} />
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
