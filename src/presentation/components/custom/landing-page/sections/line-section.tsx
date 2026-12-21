import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { LINE_STATIONS } from "~/src/data/marketing"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { LineStation } from "~/src/presentation/components/custom/landing-page/components/line-station"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"
import { SECTION_CLASSES } from "~/src/presentation/components/custom/section-styles"

export const LineSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.line")

  return (
    <section className="relative border-t border-border" id={MARKETING_SECTION_IDS.FOUNDATION}>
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
            {LINE_STATIONS.map((station) => (
              <LineStation key={station.id} station={station} />
            ))}
          </HighlightGroup>
        </Reveal>
      </div>
    </section>
  )
}
