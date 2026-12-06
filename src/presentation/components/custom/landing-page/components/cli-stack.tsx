import type { JSX } from "react"

import { CHOICE, CHOICE_GROUP, NONE, type Stack } from "@saasyland/stack"
import { ArrowRight } from "lucide-react"
import { Link } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { CLI_LATER_GROUP, cliGeneratedAnswers, cliLaterGroups } from "~/src/lib/cli"
import { cn } from "~/src/lib/cn"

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

const MARQUEE_DUPLICATES = ["first", "second"] as const

const GENERATED: readonly Stack["answer"][] = CLI_STACK_CHOICES.flatMap((choiceId) => cliGeneratedAnswers(choiceId)).filter(
  ([, optionId]) => optionId !== NONE,
)

const ON_THE_ROADMAP: readonly Stack["answer"][] = cliLaterGroups()
  .filter(({ group }) => group === CLI_LATER_GROUP.FRAMEWORKS)
  .flatMap(({ answers }) => answers)

const ITEM_CLASSNAME = "px-5 text-body-sm font-medium whitespace-nowrap md:px-7"

export const CliStack = (): JSX.Element => {
  const t = useTranslations("pages.landing.features.stack")
  const stack = useTranslations("stack")

  const label = ([choiceId, optionId]: Stack["answer"]): string => stack(`${choiceId}.options.${optionId}`)

  return (
    <div className="mx-auto flex w-full max-w-site flex-col overflow-hidden border-t border-border md:flex-row md:items-stretch">
      <div className="flex items-center justify-between gap-4 px-6 pt-4 md:contents">
        <p className="text-label text-muted-foreground uppercase md:flex md:w-56 md:shrink-0 md:items-center md:border-r md:border-border md:px-8">
          {t("cli")}
        </p>
        <Link
          className="group inline-flex items-center gap-1.5 rounded-sm text-label text-muted-foreground uppercase transition-colors duration-200 ease-exp outline-none hover:text-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid md:order-last md:shrink-0 md:rounded-none md:border-l md:border-border md:px-8"
          href={ROUTES.DOCS.PROJECT.ROADMAP}
        >
          {t("roadmapLink")}
          <ArrowRight
            aria-hidden
            className="size-3 transition-transform duration-200 ease-exp group-hover:translate-x-0.5"
            strokeWidth={2}
          />
        </Link>
      </div>

      <div className="relative min-w-0 flex-1 overflow-hidden py-5">
        <div className="flex w-max animate-marquee items-center [animation-direction:reverse] [animation-duration:48s] focus-within:paused hover:paused motion-reduce:paused">
          {MARQUEE_DUPLICATES.map((set) => (
            <div aria-hidden={set === "second" || undefined} className="flex items-center" key={set}>
              {GENERATED.map((answer) => (
                <span className={cn(ITEM_CLASSNAME, "text-foreground")} key={`${set}-${answer.join("-")}`}>
                  {label(answer)}
                </span>
              ))}
              <span aria-hidden className="mx-5 h-4 w-px shrink-0 bg-border md:mx-7" />
              <span className="pr-1 pl-5 text-label whitespace-nowrap text-muted-foreground uppercase md:pl-7">{t("roadmap")}</span>
              {ON_THE_ROADMAP.map((answer) => (
                <span className={cn(ITEM_CLASSNAME, "text-muted-foreground")} key={`${set}-${answer.join("-")}`}>
                  {label(answer)}
                </span>
              ))}
              <span aria-hidden className="mx-5 h-4 w-px shrink-0 bg-border md:mx-7" />
            </div>
          ))}
        </div>

        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-linear-to-r from-background to-transparent md:w-24"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-linear-to-l from-background to-transparent md:w-24"
        />
      </div>
    </div>
  )
}
