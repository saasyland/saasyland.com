import type { JSX } from "react"

import { Check } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LANDING } from "~/src/modules/_core/constants/landing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { useFormat } from "~/src/hooks/intl/use-format"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"
import { ConceptLoop } from "~/src/presentation/components/custom/landing-page/concept-loop"
import { Reveal } from "~/src/presentation/components/custom/landing-page/reveal"

import { SECTION_CLASSES } from "~/src/presentation/styles/classes/page"

const RECORD_ITEMS = ["coverage", "gate", "suites", "flows", "locales", "auth", "author"] as const

export const RecordSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.record")
  const format = useFormat()

  return (
    <section aria-label={t("ariaLabel")} className="relative border-t border-border">
      <div className={SECTION_CLASSES.CONTAINER}>
        <Reveal variant="heading">
          <h2 className="max-w-[16ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className={SECTION_CLASSES.LEAD}>{t("repository-facts.lead", REPOSITORY_FACTS)}</p>
        </Reveal>

        <Reveal className="mt-14 [--rise-delay:100ms] md:mt-20">
          <div className="grid gap-x-10 border-b border-border pb-3 md:grid-cols-[1fr_1.5fr]">
            <p className="text-label text-muted-foreground uppercase">{t("columns.claim")}</p>
            <p className="hidden text-label text-muted-foreground uppercase md:block">{t("columns.evidence")}</p>
          </div>

          <HighlightGroup className="-mx-4 divide-y divide-border" element="dl" name="record-highlight">
            {RECORD_ITEMS.map((id) => (
              <HighlightItem className="grid gap-x-10 px-4 py-5 md:grid-cols-[1fr_1.5fr] md:items-baseline" id={id} key={id}>
                <dt className="flex items-baseline gap-2.5 text-body-sm font-medium text-foreground">
                  <Check aria-hidden className="size-3.5 shrink-0 translate-y-0.5 text-ring" strokeWidth={2.25} />
                  {t(`repository-facts.items.${id}.claim`, {
                    ...REPOSITORY_FACTS,
                    authCost: format.currency({ amount: LANDING.AUTH_COST_PER_USER, format: I18N.FORMATS.number.price }),
                  })}
                </dt>
                <dd className="mt-1.5 ml-6 text-spec wrap-break-word text-muted-foreground md:mt-0 md:ml-0">
                  {t(`repository-facts.items.${id}.evidence`, REPOSITORY_FACTS)}
                </dd>
              </HighlightItem>
            ))}
          </HighlightGroup>

          <ConceptLoop
            className="mt-12 max-w-2xl max-sm:hidden"
            isDecorative
            label={t("title")}
            name="record-audit"
            sizes="(min-width: 48rem) 42rem, calc(100vw - 3rem)"
          />
        </Reveal>
      </div>
    </section>
  )
}
