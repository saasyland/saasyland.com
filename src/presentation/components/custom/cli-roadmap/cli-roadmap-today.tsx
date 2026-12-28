import type { JSX, ReactNode } from "react"

import { CHOICE, CHOICE_GROUP } from "@saasyland/stack"
import { useTranslations } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useStackNames } from "~/src/hooks/site/use-stack-names"

import { cliGeneratedAnswers } from "~/src/lib/cli/cli"

const TODAY: readonly (readonly [string, ...string[]])[] = [
  [CHOICE.ARCHITECTURE],
  [CHOICE.FRAMEWORK, CHOICE.LIBRARY],
  [CHOICE.DATABASE, CHOICE.PROVIDER, CHOICE.ORM],
  [CHOICE.DEPLOYMENT],
  [CHOICE.AUTH],
  [CHOICE.BILLING],
  [CHOICE.EMAIL],
  [CHOICE_GROUP.EXTRAS],
]

const STRONG_TAGS = { b: (chunks: ReactNode) => <strong>{chunks}</strong> }

export const CliRoadmapToday = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormat()
  const { names } = useStackNames()

  const generated = TODAY.filter((choiceIds) => choiceIds.every((choiceId) => cliGeneratedAnswers(choiceId).length > 0))

  const optionsOf = (choiceIds: readonly string[]): Record<string, string> =>
    Object.fromEntries(
      choiceIds.map((choiceId) => [choiceId, format.list(names(cliGeneratedAnswers(choiceId)), I18N.FORMATS.list.disjunction)]),
    )

  return (
    <ul>
      {generated.map((choiceIds) => {
        const [topic] = choiceIds

        return <li key={topic}>{t.rich(`today.${topic}`, { ...optionsOf(choiceIds), ...STRONG_TAGS })}</li>
      })}
    </ul>
  )
}
