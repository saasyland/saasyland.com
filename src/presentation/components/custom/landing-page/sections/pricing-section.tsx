import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { ArrowRight, Check } from "lucide-react"
import { useFormatter, useTranslations } from "use-intl/react"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { LICENSE_TIER, LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { ILLUSTRATIVE_HOURLY_RATE } from "~/src/data/marketing"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { SECTION_CLASSES } from "~/src/presentation/theme/layout"

import { OtherOptions } from "~/src/presentation/components/custom/landing-page/components/other-options"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"
import { TierSignUpLink } from "~/src/presentation/components/custom/landing-page/components/tier-sign-up-link"
import { PRICE_TAGS } from "~/src/presentation/components/custom/pricing/price"
import { PricingTiers } from "~/src/presentation/components/custom/pricing/pricing-tiers"
import { PricingTrust } from "~/src/presentation/components/custom/pricing/pricing-trust"
import { RegionalPricing } from "~/src/presentation/components/custom/pricing/regional-pricing"
import { TierColumn } from "~/src/presentation/components/custom/pricing/tier-column"
import { TierStructuredData } from "~/src/presentation/components/custom/pricing/tier-structured-data"
import { TierPriceInHours } from "~/src/presentation/components/custom/tier-price"

import { ROUTES } from "~/src/routes"

const GRID_DELAY_MS = 100

const LEDGER_TAGS = { ...PRICE_TAGS, ...REPOSITORY_FACTS, hours: () => <TierPriceInHours tier={LICENSE_TIER.CORE} /> }

export const PricingSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.pricing")
  const format = useFormatter()

  return (
    <section className="relative border-t border-border" id={MARKETING_SECTION_IDS.PRICING}>
      <TierStructuredData />
      <div className={SECTION_CLASSES.CONTAINER}>
        <Reveal variant="heading">
          <div className="grid gap-x-16 gap-y-5 md:grid-cols-[1.1fr_1fr] md:items-end">
            <h2 className="max-w-[12ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
            <div>
              <p className="text-lead text-pretty text-muted-foreground">{t("description")}</p>
              <Link
                className="group mt-5 inline-block rounded-sm text-body-sm font-medium text-pretty text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                to={ROUTES.TANSTACK_START}
              >
                {t("license.product")}
                <ArrowRight
                  aria-hidden
                  className="ml-2 inline size-3.5 align-[-0.125em] transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
                  strokeWidth={2}
                />
              </Link>
            </div>
          </div>
        </Reveal>

        <Reveal className="mt-14 md:mt-20" delay={GRID_DELAY_MS}>
          <div className="@container">
            <RegionalPricing className="top-[calc(var(--spacing-header)+var(--spacing)*3)]" />
            <PricingTiers>
              {LICENSE_TIERS.map((tier) => (
                <TierColumn key={tier} tier={tier}>
                  <TierSignUpLink tier={tier} />
                </TierColumn>
              ))}
            </PricingTiers>
          </div>
          <PricingTrust />

          <p className="mt-8 flex max-w-3xl items-start gap-3">
            <Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-ring" strokeWidth={2.25} />
            <span className="text-body-sm text-pretty text-muted-foreground">{t("repository-facts.assurance", REPOSITORY_FACTS)}</span>
          </p>
        </Reveal>

        <Reveal className="mt-12 md:mt-14" delay={GRID_DELAY_MS} variant="quiet">
          <OtherOptions />
        </Reveal>

        <Reveal className="mt-20 border-t border-border pt-14 md:mt-28 md:pt-16" delay={GRID_DELAY_MS}>
          <div className="grid gap-x-16 gap-y-6 md:grid-cols-[1fr_1fr] md:items-start">
            <p className="text-display-blast text-balance text-foreground">{t("ledger.lead")}</p>
            <p className="text-body text-pretty text-muted-foreground">
              {t.rich("ledger.body", {
                ...LEDGER_TAGS,
                hourlyRate: format.number(ILLUSTRATIVE_HOURLY_RATE, CURRENCY_FORMAT),
              })}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
