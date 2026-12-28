import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { LANDING } from "~/src/modules/_core/constants/landing"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { LineStation } from "~/src/presentation/components/custom/landing-page/line-station"
import { Reveal } from "~/src/presentation/components/custom/landing-page/reveal"

import { SECTION_CLASSES } from "~/src/presentation/styles/classes/page"

export const LineSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.line")

  return (
    <section className="relative border-t border-border" id={ELEMENT_IDS.MARKETING_SECTION.FOUNDATION}>
      <div className={SECTION_CLASSES.CONTAINER}>
        <Reveal variant="heading">
          <h2 className="max-w-[16ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className={SECTION_CLASSES.LEAD}>{t("description")}</p>
        </Reveal>

        <Reveal className="mt-14 [--rise-delay:100ms] md:mt-20">
          <HighlightGroup
            className="grid gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-2"
            name="line-station-highlight"
          >
            {LANDING.LINE_STATIONS.map((station) => (
              <LineStation key={station.id} station={station} />
            ))}
          </HighlightGroup>
        </Reveal>
      </div>
    </section>
  )
}
