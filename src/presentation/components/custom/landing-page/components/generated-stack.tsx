import type { JSX, ReactNode } from "react"

import { CHOICE } from "@saasyland/stack"
import { useFormatter, useTranslations } from "use-intl/react"

import { CLI_TEMPLATE_SUPPORT } from "~/src/data/cli"

import { docsPageLink } from "~/src/lib/docs-link"

import { RouterLink } from "~/src/presentation/components/custom/router-link"

import { ROUTES } from "~/src/routes"

const GENERATED_STACK = [CHOICE.FRAMEWORK, CHOICE.LIBRARY, CHOICE.DEPLOYMENT] as const

export const GeneratedStack = (): JSX.Element => {
  const t = useTranslations("pages.landing.cli")
  const stack = useTranslations("stack")
  const format = useFormatter()

  const values = Object.fromEntries(
    GENERATED_STACK.map((choice) => [
      choice,
      format.list(
        CLI_TEMPLATE_SUPPORT.choices[choice].map((option) => stack(`${choice}.options.${option}`)),
        { type: "disjunction" },
      ),
    ]),
  )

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
