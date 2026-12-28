import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useStackNames } from "~/src/hooks/site/use-stack-names"

import { cliArrivingPairs, cliDependencies } from "~/src/lib/cli/cli"

const SENTENCE_SEPARATOR = " "

export const CliRoadmapNotes = (): JSX.Element | undefined => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormat()
  const { names, requirement, topic } = useStackNames()

  const notYet = cliArrivingPairs().map((pair) => t("notYet", { answers: format.list(names(pair)) }))
  const needed = cliDependencies().map(({ answers, needs, questions }) =>
    t("needs", {
      count: questions.length + answers.length,
      requirement: requirement(needs),
      subjects: format.list([...questions.map((choiceId) => topic(choiceId)), ...names(answers)]),
    }),
  )

  const sentences = [...notYet, ...needed]
  if (sentences.length === 0) {
    return
  }

  return (
    <p>
      <em>{t("notes", { sentences: sentences.join(SENTENCE_SEPARATOR) })}</em>
    </p>
  )
}
