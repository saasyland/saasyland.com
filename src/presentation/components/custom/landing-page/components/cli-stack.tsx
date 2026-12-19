import type { JSX } from "react"

import { CHOICE, CHOICE_GROUP, NONE, type Stack } from "@saasyland/stack"
import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cliGeneratedAnswers } from "~/src/lib/cli"
import { docsPageLink } from "~/src/lib/docs-link"

import { Marquee } from "~/src/presentation/components/custom/landing-page/components/marquee"
import { RouterLink } from "~/src/presentation/components/custom/router-link"

import { ROUTES } from "~/src/routes"

const CLI_STACK_CHOICES = [
  CHOICE.FRAMEWORK,
  CHOICE.LIBRARY,
  CHOICE.API,
  CHOICE.DEPLOYMENT,
  CHOICE.DATABASE,
  CHOICE.ORM,
  CHOICE.AUTH,
  CHOICE.BILLING,
  CHOICE.EMAIL,
  CHOICE.CONTENT,
  CHOICE_GROUP.EXTRAS,
] as const

const GENERATED: readonly Stack["answer"][] = CLI_STACK_CHOICES.flatMap((choiceId) => cliGeneratedAnswers(choiceId)).filter(
  ([, optionId]) => optionId !== NONE,
)

const ITEM_CLASSNAME = "px-5 text-body-sm font-medium whitespace-nowrap text-foreground md:px-7"

export const CliStack = (): JSX.Element => {
  const t = useTranslations("pages.landing.features.stack")
  const stack = useTranslations("stack")

  return (
    <div className="mx-auto flex w-full max-w-site flex-col overflow-hidden border-t border-border md:flex-row md:items-stretch">
      <div className="flex items-center justify-between gap-4 px-6 pt-4 md:contents">
        <p className="text-label text-muted-foreground uppercase md:flex md:w-56 md:shrink-0 md:items-center md:border-r md:border-border md:px-8">
          {t("cli")}
        </p>
        <RouterLink
          className="group inline-flex items-center gap-1.5 rounded-sm text-label text-muted-foreground uppercase transition-colors duration-200 ease-exp outline-none hover:text-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid md:order-last md:shrink-0 md:rounded-none md:border-l md:border-border md:px-8"
          {...docsPageLink(ROUTES.DOCS.PROJECT.ROADMAP)}
        >
          {t("roadmapLink")}
          <ArrowRight
            aria-hidden
            className="size-3 transition-transform duration-200 ease-exp group-hover:translate-x-0.5"
            strokeWidth={2}
          />
        </RouterLink>
      </div>

      <Marquee isReversed>
        {GENERATED.map(([choiceId, optionId]) => (
          <span className={ITEM_CLASSNAME} key={`${choiceId}-${optionId}`}>
            {stack(`${choiceId}.options.${optionId}`)}
          </span>
        ))}
      </Marquee>
    </div>
  )
}
