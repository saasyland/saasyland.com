import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { AUTH_COST_PER_USER } from "~/src/data/marketing"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"
import { StarCount } from "~/src/presentation/components/custom/landing-page/components/repository-stars"

const FACT_KEYS = ["coverage", "tests", "languages", "components", "mau", "stars", "upkeep", "types", "tables", "admin"] as const

export const ProofSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.proof")
  const format = useFormatter()

  const values = { ...REPOSITORY_FACTS, authCost: format.number(AUTH_COST_PER_USER, CURRENCY_FORMAT) }

  return (
    <section className="relative border-t border-border">
      <div className="mx-auto w-full max-w-site">
        <HighlightGroup className="grid grid-cols-2 gap-px bg-border md:grid-cols-5" element="dl" name="proof-highlight">
          {FACT_KEYS.map((key) => (
            <HighlightItem className="bg-background px-6 py-8 md:px-8 md:py-10" id={key} key={key}>
              <dt className="text-label break-words text-muted-foreground uppercase">{t(`facts.${key}.label`)}</dt>
              <dd className="mt-3 text-headline-support leading-none text-foreground tabular-nums">
                {key === "stars" ? <StarCount /> : t(`facts.${key}.value`, values)}
              </dd>
              <dd className="mt-2 text-body-sm text-pretty text-muted-foreground">{t(`facts.${key}.note`, REPOSITORY_FACTS)}</dd>
            </HighlightItem>
          ))}
        </HighlightGroup>
      </div>
    </section>
  )
}
