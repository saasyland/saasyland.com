import type { JSX } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import { useStackNames } from "~/src/hooks/use-stack-names"

import { cliArrivingPairs, cliDependencies } from "~/src/lib/cli/cli"

const SENTENCE_SEPARATOR = " "

export const CliRoadmapNotes = (): JSX.Element | undefined => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormatter()
  const { list, name, requirement, topic } = useStackNames()

  const notYet = cliArrivingPairs().map((pair) => t("notYet", { answers: list({ answers: pair, type: "conjunction" }) }))
  const needed = cliDependencies().map(({ answers, needs, questions }) =>
    t("needs", {
      count: questions.length + answers.length,
      requirement: requirement(needs),
      subjects: format.list([...questions.map((choiceId) => topic(choiceId)), ...answers.map((answer) => name(answer))]),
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
