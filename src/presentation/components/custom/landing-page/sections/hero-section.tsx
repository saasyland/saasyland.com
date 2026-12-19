import { type JSX, type ReactNode, useState } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { useSectionLink } from "~/src/hooks/use-section-link"

import { CLI_GENERATION_VALUES, PACKAGE_MANAGERS, SCAFFOLD_TARGET } from "~/src/data/cli"
import { BILLING_GENERATION } from "~/src/data/marketing"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { REFUND_TERMS } from "~/src/data/refunds"

import { CopyButton } from "~/src/presentation/components/custom/copy-button"
import { ctaVariants } from "~/src/presentation/components/custom/cta-link"
import { Accent } from "~/src/presentation/components/custom/landing-page/components/accent"
import { ConceptLoop } from "~/src/presentation/components/custom/landing-page/components/concept-loop"
import { OpenSourceLink } from "~/src/presentation/components/custom/landing-page/components/repository-stars"
import { RunnerTabs } from "~/src/presentation/components/custom/landing-page/components/runner-tabs"
import { PRICE_TAGS } from "~/src/presentation/components/custom/pricing"

import { ROUTES } from "~/src/routes"

const HERO_TAGS = {
  accent: (chunks: ReactNode) => (
    <span className="md:inline-block md:[--draw-delay:400ms] md:motion-safe:[&_svg]:animate-draw">
      <Accent id="hero" text={chunks} />
    </span>
  ),

  billing: BILLING_GENERATION,
  strong: (chunks: ReactNode) => <strong className="font-medium text-foreground">{chunks}</strong>,
}

const ANCHOR_TAGS = { ...PRICE_TAGS, days: REFUND_TERMS.WITHDRAWAL_DAYS }

const HERO_IMAGE_SIZES =
  "(min-width: 80rem) calc(80rem - 5rem - 2px), (min-width: 48rem) calc(100vw - 5rem - 2px), (min-width: 40rem) calc((100vw - 3rem - 2px) * 1.35), calc((100vw - 3rem - 2px) * 1.9)"

const InstallCommand = (): JSX.Element => {
  const t = useTranslations("pages.landing.hero")
  const [runner, setRunner] = useState<(typeof PACKAGE_MANAGERS)[number]>(PACKAGE_MANAGERS[0])

  const command = `${runner.exec} ${SCAFFOLD_TARGET}`

  return (
    <div>
      <RunnerTabs className="bg-background/40 px-2 py-1.5" onSelect={setRunner} taken={runner.id} />
      <div className="flex items-center justify-between gap-4 border-b border-border bg-background/40 py-2 pr-2 pl-4">
        <code className="truncate font-mono text-spec text-muted-foreground">
          <span aria-hidden className="mr-2 text-muted-foreground/50 select-none">
            $
          </span>
          {command}
        </code>
        <CopyButton copiedLabel={t("surface.copied")} copyLabel={t("surface.copy")} value={command} />
      </div>
    </div>
  )
}

export const HeroSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.hero")
  const pricing = useSectionLink({ hash: MARKETING_SECTION_IDS.PRICING, to: ROUTES.HOME })
  const foundation = useSectionLink({ hash: MARKETING_SECTION_IDS.FOUNDATION, to: ROUTES.HOME })

  return (
    <section className="relative overflow-hidden" id={MARKETING_SECTION_IDS.FLOOR}>
      <div aria-hidden className="field-grid pointer-events-none absolute inset-0" />
      <div aria-hidden className="field-signal pointer-events-none absolute inset-0" />

      <div className="relative mx-auto w-full max-w-site px-6 pt-32 pb-16 md:px-10 md:pt-40 md:pb-20">
        <OpenSourceLink className="-mt-10 mb-6 sm:motion-safe:animate-rise md:-mt-14" />

        <h1 className="max-w-[14em] text-display-hero text-balance text-foreground sm:motion-safe:animate-rise">
          {t.rich("title", { ...HERO_TAGS, ...REPOSITORY_FACTS })}
        </h1>

        <p className="mt-6 max-w-2xl text-lead text-pretty text-muted-foreground sm:[--rise-delay:100ms] sm:motion-safe:animate-rise">
          {t.rich("description", { ...HERO_TAGS, ...REPOSITORY_FACTS, ...CLI_GENERATION_VALUES })}
        </p>

        <div className="mt-9 flex flex-wrap items-center gap-x-3 gap-y-4 sm:[--rise-delay:200ms] sm:motion-safe:animate-rise">
          <a {...pricing} className={ctaVariants({ variant: "primary" })}>
            {t("ctaPrimary")}
          </a>
          <a {...foundation} className={ctaVariants({ variant: "secondary" })}>
            {t("ctaSecondary")}
            <ArrowRight
              aria-hidden
              className="size-3.5 text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
              strokeWidth={2}
            />
          </a>
        </div>

        <p className="mt-5 text-spec text-pretty text-muted-foreground sm:[--rise-delay:250ms] sm:motion-safe:animate-rise">
          {t.rich("anchor", ANCHOR_TAGS)}
        </p>

        <div className="mt-16 overflow-hidden rounded-lg border border-border bg-card sm:[--rise-distance:1rem] sm:[--rise-duration:1000ms] sm:[--rise-opacity:1] sm:motion-safe:animate-rise md:mt-20">
          <InstallCommand />
          <ConceptLoop
            className="ml-[-38%] w-[190%] max-w-none border-t border-border sm:ml-[-27%] sm:w-[135%] md:ml-0 md:w-full"
            label={t("surface.imageAlt")}
            name="app-tour"
            preloadMedia="(min-width: 48rem)"
            sizes={HERO_IMAGE_SIZES}
          />
        </div>
      </div>
    </section>
  )
}
