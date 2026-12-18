import type { JSX, ReactNode } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { useSectionLink } from "~/src/hooks/use-section-link"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { Accent } from "~/src/presentation/components/custom/landing-page/components/accent"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"

import { ROUTES } from "~/src/routes"

const CALL_TO_ACTION_TAGS = {
  accent: (chunks: ReactNode) => <Accent id="manifesto" text={chunks} />,
}

const LINE_STEP_MS = 120
const SECOND_LINE_DELAY_MS = 240

export const ManifestoSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.manifesto")
  const pricing = useSectionLink({ hash: MARKETING_SECTION_IDS.PRICING, to: ROUTES.HOME })

  return (
    <section className="relative border-t border-border" id={MARKETING_SECTION_IDS.MANIFESTO}>
      <div className="mx-auto w-full max-w-site px-6 py-section md:px-10 md:py-28">
        <Reveal variant="quiet">
          <p className="max-w-[24ch] text-headline-peak text-balance text-foreground">{t("p1")}</p>
        </Reveal>
        <Reveal variant="quiet" delay={LINE_STEP_MS}>
          <p className="mt-8 max-w-[43.5rem] text-statement text-pretty text-muted-foreground">
            {t("repository-facts.p2", REPOSITORY_FACTS)}
          </p>
        </Reveal>
        <Reveal variant="block" delay={SECOND_LINE_DELAY_MS}>
          <p className="mt-12 text-display-gate text-balance text-foreground">
            <a {...pricing} className="group focus-visible:outline-2 focus-visible:outline-offset-6 focus-visible:outline-ring">
              {t.rich("p3", CALL_TO_ACTION_TAGS)}
              <ArrowRight
                aria-hidden
                className="ml-[0.3em] inline size-[0.62em] text-ring transition-transform duration-200 ease-exp group-hover:translate-x-1.5 motion-reduce:transition-none"
                strokeWidth={2.5}
              />
            </a>
          </p>
        </Reveal>
      </div>
    </section>
  )
}
