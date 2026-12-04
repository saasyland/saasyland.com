import type { JSX, ReactNode } from "react"

import { CHOICE, CHOICE_GROUP, NONE, type Stack } from "@saasyland/stack"
import { useFormatter, useTranslations } from "use-intl/react"

import { useStackNames } from "~/src/hooks/use-stack-names"

import { CLI_NEXT } from "~/src/data/cli"

import { cliArrivingPairs, cliDependencies, cliGeneratedAnswers, cliLaterGroups } from "~/src/lib/cli"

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

const SENTENCE_SEPARATOR = " "

const isLeftOut = ([, optionId]: Stack["answer"]): boolean => optionId === NONE

const strong = (chunks: ReactNode): JSX.Element => <strong>{chunks}</strong>

export const CliRoadmapToday = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const { list } = useStackNames()

  return (
    <ul>
      {TODAY.filter((choiceIds) => choiceIds.every((choiceId) => cliGeneratedAnswers(choiceId).length > 0)).map(([key, ...choiceIds]) => (
        <li key={key}>
          {t.rich(`today.${key}`, {
            ...Object.fromEntries([key, ...choiceIds].map((choiceId) => [choiceId, list(cliGeneratedAnswers(choiceId), "disjunction")])),
            b: strong,
          })}
        </li>
      ))}
    </ul>
  )
}

export const CliRoadmapNotes = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormatter()
  const { list, name, requirement, topic } = useStackNames()

  const clauses = [
    ...cliArrivingPairs().map((pair) => t("notYet", { answers: list(pair, "conjunction") })),
    ...cliDependencies().map(({ answers, needs, questions }) =>
      t("needs", {
        count: questions.length + answers.length,
        requirement: requirement(needs),
        subjects: format.list([...questions.map((choiceId) => topic(choiceId)), ...answers.map((answer) => name(answer))]),
      }),
    ),
  ]

  return (
    <>
      {[clauses]
        .filter((notes) => notes.length > 0)
        .map((notes) => (
          <p key="notes">
            <em>{t("notes", { sentences: notes.join(SENTENCE_SEPARATOR) })}</em>
          </p>
        ))}
    </>
  )
}

export const CliRoadmapNext = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormatter()
  const { list, name, requirement } = useStackNames()

  const steps = [
    ...cliArrivingPairs().map((pair) => t("together", { answers: list(pair, "conjunction") })),
    ...CLI_NEXT.map((answers) =>
      format.list([
        ...answers.filter((answer) => !isLeftOut(answer)).map((answer) => name(answer)),
        ...[answers.filter((answer) => isLeftOut(answer))]
          .filter((leftOut) => leftOut.length > 0)
          .map((leftOut) =>
            t("without", {
              requirements: format.list(
                leftOut.map(([choiceId]) => requirement(choiceId)),
                { type: "disjunction" },
              ),
            }),
          ),
      ]),
    ),
  ]

  return (
    <ol>
      {steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  )
}

export const CliRoadmapLater = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormatter()
  const { list } = useStackNames()

  return (
    <p>
      {t("later", {
        groups: format.list(cliLaterGroups().map(({ answers, group }) => t(`groups.${group}`, { options: list(answers, "conjunction") }))),
      })}
    </p>
  )
}

export const CliRoadmapWorkingOn = (): JSX.Element => {
  const t = useTranslations("stack.repository-facts.roadmap")
  const format = useFormatter()
  const { list } = useStackNames()

  return <>{t("workingOn", { pairs: format.list(cliArrivingPairs().map((pair) => list(pair, "conjunction"))) })}</>
}
