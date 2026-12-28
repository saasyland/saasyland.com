import type { JSX, ReactNode } from "react"

import { CHOICE } from "@saasyland/stack"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CLI } from "~/src/modules/_core/constants/cli"

import { useFormat } from "~/src/hooks/intl/use-format"

import { docsPageLink } from "~/src/lib/docs/docs-link"

import { RouterLink } from "~/src/presentation/components/custom/navigation/router-link"

import { ROUTES } from "~/src/routes"

const GENERATED_STACK = [CHOICE.FRAMEWORK, CHOICE.LIBRARY, CHOICE.DEPLOYMENT] as const

const STACK_TAGS = {
  roadmap: (chunks: ReactNode) => (
    <RouterLink
      className="rounded-sm text-foreground underline underline-offset-4 outline-none hover:text-muted-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-4 data-focus-visible:outline-ring data-focus-visible:outline-solid"
      {...docsPageLink(ROUTES.DOCS.PROJECT.ROADMAP)}
    >
      {chunks}
    </RouterLink>
  ),
}

export const GeneratedStack = (): JSX.Element => {
  const t = useTranslations("pages.landing.cli")
  const stack = useTranslations("stack")
  const format = useFormat()

  const values = Object.fromEntries(
    GENERATED_STACK.map((choice) => [
      choice,
      format.list(
        CLI.TEMPLATE_SUPPORT.choices[choice].map((option) => stack(`${choice}.options.${option}`)),
        I18N.FORMATS.list.disjunction,
      ),
    ]),
  )

  return <p className="mt-4 max-w-2xl text-lead text-pretty text-muted-foreground">{t.rich("stack", { ...values, ...STACK_TAGS })}</p>
}
