import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LANDING } from "~/src/modules/_core/constants/landing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { useFormat } from "~/src/hooks/intl/use-format"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"
import { StarCount } from "~/src/presentation/components/custom/landing-page/star-count"

const FACT_KEYS = ["coverage", "tests", "languages", "components", "mau", "stars", "upkeep", "types", "tables", "admin"] as const

export const ProofSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.proof")
  const format = useFormat()

  const values = {
    ...REPOSITORY_FACTS,
    authCost: format.currency({ amount: LANDING.AUTH_COST_PER_USER, format: I18N.FORMATS.number.price }),
  }

  return (
    <section className="relative border-t border-border">
      <div className="mx-auto w-full max-w-site">
        <HighlightGroup className="grid grid-cols-2 gap-px bg-border md:grid-cols-5" element="dl" name="proof-highlight">
          {FACT_KEYS.map((key) => (
            <HighlightItem className="bg-background px-6 py-8 md:px-8 md:py-10" id={key} key={key}>
              <dt className="text-label wrap-break-word text-muted-foreground uppercase">{t(`facts.${key}.label`)}</dt>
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
