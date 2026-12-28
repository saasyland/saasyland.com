import { type JSX, type ReactNode, Suspense } from "react"

import { useTranslations } from "use-intl/react"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { CliConfigurator } from "~/src/presentation/components/custom/landing-page/cli-configurator"
import { GeneratedStack } from "~/src/presentation/components/custom/landing-page/generated-stack"
import { INIT_COMMAND_TAGS } from "~/src/presentation/components/custom/landing-page/init-command-tags"
import { Reveal } from "~/src/presentation/components/custom/landing-page/reveal"

import { SECTION_CLASSES } from "~/src/presentation/styles/classes/page"

const REUSE_VALUES = {
  ...CLI.GENERATION_VALUES,
  accent: (chunks: ReactNode) => <strong className="font-medium text-foreground">{chunks}</strong>,
}

export const CliSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.cli")

  return (
    <section className="relative border-t border-border" id={ELEMENT_IDS.MARKETING_SECTION.CLI}>
      <div className={SECTION_CLASSES.CONTAINER}>
        <Reveal variant="heading">
          <h2 className="max-w-[18ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className={SECTION_CLASSES.LEAD}>{t.rich("lead", { ...REPOSITORY_FACTS, ...CLI.GENERATION_VALUES, ...INIT_COMMAND_TAGS })}</p>
          <GeneratedStack />
        </Reveal>

        <Reveal className="-mx-6 mt-14 [--rise-delay:100ms] sm:mx-0 md:mt-20" variant="quiet">
          <Suspense>
            <CliConfigurator />
          </Suspense>
        </Reveal>

        <Reveal className="mt-14 [--rise-delay:100ms] md:mt-16" variant="quiet">
          <h3 className="max-w-[34ch] text-headline-support text-balance text-foreground">{t("reuse.title")}</h3>
          <p className={SECTION_CLASSES.LEAD}>{t.rich("reuse.body", REUSE_VALUES)}</p>
        </Reveal>
      </div>
    </section>
  )
}
