import type { JSX, ReactNode } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { useSectionLink } from "~/src/hooks/use-section-link"

import { CLI_GENERATION_VALUES } from "~/src/data/cli"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { CtaLink, ctaVariants } from "~/src/presentation/components/custom/cta-link"
import { INIT_COMMAND_TAGS } from "~/src/presentation/components/custom/landing-page/components/init-command"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"
import { Price } from "~/src/presentation/components/custom/pricing/price"

import { ROUTES } from "~/src/routes"

const DETAIL_DELAY_MS = 100
const TERMS_DELAY_MS = 200

const BADGES = ["projects", "license", "fees"] as const

const TITLE_TAGS = { line: (chunks: ReactNode) => <span className="block">{chunks}</span> }

export const GateSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.gate")
  const pricing = useSectionLink({ hash: MARKETING_SECTION_IDS.PRICING, to: ROUTES.HOME })

  return (
    <section className="relative overflow-hidden border-t border-border" id={MARKETING_SECTION_IDS.GATE}>
      <div aria-hidden className="field-grid pointer-events-none absolute inset-0" />
      <div aria-hidden className="field-signal field-taper pointer-events-none absolute inset-0" />

      <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center px-6 py-section text-center md:py-36">
        <Reveal variant="heading">
          <h2 className="text-display-gate text-balance text-foreground">{t.rich("title", TITLE_TAGS)}</h2>
          <p className="mx-auto mt-6 max-w-xl text-lead text-pretty text-muted-foreground">{t("description")}</p>
        </Reveal>

        <Reveal className="mt-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-4" delay={DETAIL_DELAY_MS}>
          <a {...pricing} className={ctaVariants({ variant: "primary" })}>
            {t("ctaPrimary")}
          </a>
          <CtaLink variant="secondary" to={ROUTES.DOCS.INDEX}>
            {t("content.ctaSecondary")}
            <ArrowRight
              aria-hidden
              className="size-3.5 text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
              strokeWidth={2}
            />
          </CtaLink>
        </Reveal>

        <Reveal className="mt-12 w-full" delay={TERMS_DELAY_MS} variant="quiet">
          <p className="flex flex-wrap items-baseline justify-center gap-x-2.5 gap-y-1">
            <span className="text-price text-foreground tabular-nums">
              <Price tier={LICENSE_TIER.CORE} />
            </span>{" "}
            <span className="text-spec text-muted-foreground">{t("terms")}</span>
          </p>

          <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-1.5 text-label text-muted-foreground uppercase">
            {BADGES.map((badge) => (
              <li
                className="relative after:absolute after:start-full after:w-6 after:text-center after:text-muted-foreground/30 after:content-['·'_/_''] last:after:hidden"
                key={badge}
              >
                {t(`badges.${badge}`)}
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-5 max-w-lg text-body-sm text-pretty text-muted-foreground">
            {t.rich("assurance", { ...CLI_GENERATION_VALUES, ...INIT_COMMAND_TAGS })}
          </p>
        </Reveal>
      </div>
    </section>
  )
}
