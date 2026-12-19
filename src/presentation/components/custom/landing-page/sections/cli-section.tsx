import { type JSX, type ReactNode, Suspense } from "react"

import { useTranslations } from "use-intl/react"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { CLI_GENERATION_VALUES } from "~/src/data/cli"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { SECTION_CLASSES } from "~/src/presentation/theme/layout"

import { CliConfigurator } from "~/src/presentation/components/custom/landing-page/components/cli-configurator"
import { GeneratedStack } from "~/src/presentation/components/custom/landing-page/components/generated-stack"
import { INIT_COMMAND_TAGS } from "~/src/presentation/components/custom/landing-page/components/init-command"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"

const FRAME_DELAY_MS = 100

const REUSE_VALUES = {
  ...CLI_GENERATION_VALUES,
  accent: (chunks: ReactNode) => <strong className="font-medium text-foreground">{chunks}</strong>,
}

export const CliSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.cli")

  return (
    <section className="relative border-t border-border" id={MARKETING_SECTION_IDS.CLI}>
      <div className={SECTION_CLASSES.CONTAINER}>
        <Reveal variant="heading">
          <h2 className="max-w-[18ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className={SECTION_CLASSES.LEAD}>{t.rich("lead", { ...REPOSITORY_FACTS, ...CLI_GENERATION_VALUES, ...INIT_COMMAND_TAGS })}</p>
          <GeneratedStack />
        </Reveal>

        <Reveal className="-mx-6 mt-14 sm:mx-0 md:mt-20" delay={FRAME_DELAY_MS} variant="quiet">
          <Suspense>
            <CliConfigurator />
          </Suspense>
        </Reveal>

        <Reveal className="mt-14 md:mt-16" delay={FRAME_DELAY_MS} variant="quiet">
          <h3 className="max-w-[34ch] text-headline-support text-balance text-foreground">{t("reuse.title")}</h3>
          <p className={SECTION_CLASSES.LEAD}>{t.rich("reuse.body", REUSE_VALUES)}</p>
        </Reveal>
      </div>
    </section>
  )
}
