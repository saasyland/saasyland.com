import type { JSX, ReactNode } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { LICENSE } from "~/src/modules/license/license.constants"

import { useSectionLink } from "~/src/hooks/site/use-section-link"

import { INIT_COMMAND_TAGS } from "~/src/presentation/components/custom/landing-page/init-command-tags"
import { Reveal } from "~/src/presentation/components/custom/landing-page/reveal"
import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"
import { Price } from "~/src/presentation/components/custom/pricing/price"

import { ctaVariants } from "~/src/presentation/styles/classes/cta"

import { ROUTES } from "~/src/routes"

const BADGES = ["projects", "license", "fees"] as const

const TITLE_TAGS = { line: (chunks: ReactNode) => <span className="block">{chunks}</span> }

export const GateSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.gate")
  const pricing = useSectionLink({ hash: ELEMENT_IDS.MARKETING_SECTION.PRICING, to: ROUTES.HOME })

  return (
    <section className="relative overflow-hidden border-t border-border" id={ELEMENT_IDS.MARKETING_SECTION.GATE}>
      <div aria-hidden className="field-grid pointer-events-none absolute inset-0" />
      <div aria-hidden className="field-signal field-taper pointer-events-none absolute inset-0" />

      <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center px-6 py-section text-center md:py-36">
        <Reveal variant="heading">
          <h2 className="text-display-gate text-balance text-foreground">{t.rich("title", TITLE_TAGS)}</h2>
          <p className="mx-auto mt-6 max-w-xl text-lead text-pretty text-muted-foreground">{t("description")}</p>
        </Reveal>

        <Reveal className="mt-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-4 [--rise-delay:100ms]">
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

        <Reveal className="mt-12 w-full [--rise-delay:200ms]" variant="quiet">
          <p className="flex flex-wrap items-baseline justify-center gap-x-2.5 gap-y-1">
            <span className="text-price text-foreground tabular-nums">
              <Price tier={LICENSE.TIER.CORE} />
            </span>{" "}
            <span className="text-spec text-muted-foreground">{t("terms")}</span>
          </p>

          <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-1.5 text-label text-muted-foreground uppercase">
            {BADGES.map((badge) => (
              <li
                className="relative after:absolute after:inset-s-full after:w-6 after:text-center after:text-muted-foreground/30 after:content-['·'/''] last:after:hidden"
                key={badge}
              >
                {t(`badges.${badge}`)}
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-5 max-w-lg text-body-sm text-pretty text-muted-foreground">
            {t.rich("assurance", { ...CLI.GENERATION_VALUES, ...INIT_COMMAND_TAGS })}
          </p>
        </Reveal>
      </div>
    </section>
  )
}
