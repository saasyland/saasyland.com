import { type JSX, type ReactNode, Suspense } from "react"

import { CHOICE } from "@saasyland/stack"
import { useFormatter, useTranslations } from "use-intl/react"

import { CLI_GENERATION_VALUES, CLI_TEMPLATE_SUPPORT } from "~/src/data/cli"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { docsPageLink } from "~/src/lib/docs-link"
import { REPOSITORY_FACTS } from "~/src/lib/repository-facts"

import { CliConfigurator } from "~/src/presentation/components/custom/landing-page/components/cli-configurator"
import { INIT_COMMAND_TAGS } from "~/src/presentation/components/custom/landing-page/components/init-command"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"
import { RouterLink } from "~/src/presentation/components/custom/router-link"

import { ROUTES } from "~/src/routes"

const FRAME_DELAY_MS = 100

const REUSE_VALUES = {
  ...CLI_GENERATION_VALUES,
  accent: (chunks: ReactNode) => <strong className="font-medium text-foreground">{chunks}</strong>,
}

const GENERATED_STACK = [CHOICE.FRAMEWORK, CHOICE.LIBRARY, CHOICE.DEPLOYMENT] as const

const useGeneratedStack = (): Record<string, string> => {
  const stack = useTranslations("stack")
  const format = useFormatter()

  return Object.fromEntries(
    GENERATED_STACK.map((choice) => [
      choice,
      format.list(
        CLI_TEMPLATE_SUPPORT.choices[choice].map((option) => stack(`${choice}.options.${option}`)),
        { type: "disjunction" },
      ),
    ]),
  )
}

const GeneratedStack = (): JSX.Element => {
  const values = useGeneratedStack()
  const t = useTranslations("pages.landing.cli")

  return (
    <p className="mt-4 max-w-2xl text-lead text-pretty text-muted-foreground">
      {t.rich("stack", {
        ...values,
        roadmap: (chunks: ReactNode) => (
          <RouterLink
            className="rounded-sm text-foreground underline underline-offset-4 outline-none hover:text-muted-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-4 data-focus-visible:outline-ring data-focus-visible:outline-solid"
            {...docsPageLink(ROUTES.DOCS.PROJECT.ROADMAP)}
          >
            {chunks}
          </RouterLink>
        ),
      })}
    </p>
  )
}

export const CliSection = (): JSX.Element => {
  const t = useTranslations("pages.landing.cli")

  return (
    <section className="relative border-t border-border" id={MARKETING_SECTION_IDS.CLI}>
      <div className="mx-auto w-full max-w-site px-6 py-section md:px-10 md:py-32">
        <Reveal variant="heading">
          <h2 className="max-w-[18ch] text-headline-peak text-balance text-foreground">{t("title")}</h2>
          <p className="mt-5 max-w-2xl text-lead text-pretty text-muted-foreground">
            {t.rich("lead", { ...REPOSITORY_FACTS, ...CLI_GENERATION_VALUES, ...INIT_COMMAND_TAGS })}
          </p>
          <GeneratedStack />
        </Reveal>

        <Reveal className="-mx-6 mt-14 sm:mx-0 md:mt-20" delay={FRAME_DELAY_MS} variant="quiet">
          <Suspense>
            <CliConfigurator />
          </Suspense>
        </Reveal>

        <Reveal className="mt-14 md:mt-16" delay={FRAME_DELAY_MS} variant="quiet">
          <h3 className="max-w-[34ch] text-headline-support text-balance text-foreground">{t("reuse.title")}</h3>
          <p className="mt-5 max-w-2xl text-lead text-pretty text-muted-foreground">{t.rich("reuse.body", REUSE_VALUES)}</p>
        </Reveal>
      </div>
    </section>
  )
}
