import {
  CHOICE,
  CHOICE_GROUP,
  NONE,
  STACK_CHOICES,
  STACK_EXTRAS,
  type Stack,
  isOptionLegal,
  resolveAnswers,
  stackZodSchemas,
} from "@saasyland/stack"

import { CLI } from "~/src/modules/_core/constants/cli"
import type { Cli } from "~/src/modules/_core/types/cli"

export const cliCommand = (command: (typeof CLI.COMMAND)[keyof typeof CLI.COMMAND]): string => `${CLI.RELEASE.EXEC} ${command}`

const keepLegalAnswers = (selection: Stack["selection"]): Stack["selection"] => {
  const kept: Record<string, unknown> = {}
  for (const choice of STACK_CHOICES) {
    const answer = choice.options.find((option) => option.id === selection[choice.id])
    if (answer && isOptionLegal(answer, kept)) {
      kept[choice.id] = answer.id
    }
  }

  return kept
}

export const resolveCliAnswers = ({
  selection,
  supported,
}: {
  readonly selection: Stack["selection"]
  readonly supported: Stack["support"]["choices"]
}): Stack["partialAnswers"] => stackZodSchemas.flags.out.parse(resolveAnswers(keepLegalAnswers(selection), supported))

const isAnswer =
  ([choiceId, optionId]: Stack["answer"]) =>
  ([answeredChoiceId, answeredOptionId]: Stack["answer"]): boolean =>
    answeredChoiceId === choiceId && answeredOptionId === optionId

const ruleAnswers = (rule: Stack["rule"]): readonly Stack["answer"][] =>
  Object.entries(rule).flatMap(([choiceId, optionIds]) => optionIds.map((optionId): Stack["answer"] => [choiceId, optionId]))

export const cliArrivingWith = (answer: Stack["answer"]): readonly Stack["answer"][] => {
  const [answeredChoiceId] = answer

  return CLI.TEMPLATE_SUPPORT.arriving
    .filter((rule) => ruleAnswers(rule).some(isAnswer(answer)))
    .flatMap((rule) => ruleAnswers(rule).filter(([choiceId]) => choiceId !== answeredChoiceId))
}

const STACK_OPTIONS: readonly (readonly [string, Stack["option"]])[] = [
  ...STACK_CHOICES.flatMap((choice) => choice.options.map((option) => [choice.id, option] as const)),
  ...STACK_EXTRAS.map((extra) => [CHOICE_GROUP.EXTRAS, extra] as const),
]

const STACK_ANSWERS: readonly Stack["answer"][] = STACK_OPTIONS.map(([choiceId, option]) => [choiceId, option.id])

const SUPPORTED_ANSWERS: readonly Stack["answer"][] = [
  ...ruleAnswers(CLI.TEMPLATE_SUPPORT.choices),
  ...CLI.TEMPLATE_SUPPORT.extras.map((extra): Stack["answer"] => [CHOICE_GROUP.EXTRAS, extra]),
]

const isSupported = (answer: Stack["answer"]): boolean => SUPPORTED_ANSWERS.some(isAnswer(answer))

export const cliGeneratedAnswers = (choiceId: string): readonly Stack["answer"][] =>
  SUPPORTED_ANSWERS.filter(([answerChoiceId]) => answerChoiceId === choiceId)

export const cliArrivingPairs = (): readonly (readonly Stack["answer"][])[] =>
  CLI.TEMPLATE_SUPPORT.arriving.map((rule) => ruleAnswers(rule))

export const cliNextSteps = (): readonly Cli["nextStep"][] =>
  CLI.NEXT.map((step) => ({
    answers: step.filter(([, optionId]) => optionId !== NONE),
    withoutChoices: step.filter(([, optionId]) => optionId === NONE).map(([choiceId]) => choiceId),
  }))

const isWholeQuestion = ({ choiceId, subjects }: { readonly choiceId: string; readonly subjects: readonly Stack["answer"][] }): boolean => {
  const generated = cliGeneratedAnswers(choiceId)

  return (
    generated.some(([, optionId]) => optionId === NONE) &&
    generated.every(([, optionId]) => optionId === NONE || subjects.some(isAnswer([choiceId, optionId])))
  )
}

export const cliDependencies = (): readonly {
  readonly answers: readonly Stack["answer"][]
  readonly needs: string
  readonly questions: readonly string[]
}[] => {
  const needed = STACK_OPTIONS.filter(([choiceId, option]) => isSupported([choiceId, option.id])).flatMap(([choiceId, option]) =>
    Object.entries(option.unavailableWhen ?? {})
      .filter(([, optionIds]) => optionIds.includes(NONE))
      .map(([needs]) => ({ needs, subject: [choiceId, option.id] satisfies Stack["answer"] })),
  )

  return [...Map.groupBy(needed, ({ needs }) => needs)].map(([needs, group]) => {
    const subjects = group.map(({ subject }) => subject)
    const questions = new Set(subjects.map(([choiceId]) => choiceId).filter((choiceId) => isWholeQuestion({ choiceId, subjects })))

    return { answers: subjects.filter(([choiceId]) => !questions.has(choiceId)), needs, questions: [...questions] }
  })
}

type CliLaterGroup = (typeof CLI.LATER_GROUP)[keyof typeof CLI.LATER_GROUP]

const LATER_GROUP_OF: Readonly<Record<string, CliLaterGroup>> = {
  [CHOICE.DATABASE]: CLI.LATER_GROUP.DATABASES,
  [CHOICE.DEPLOYMENT]: CLI.LATER_GROUP.HOSTING,
  [CHOICE.FRAMEWORK]: CLI.LATER_GROUP.FRAMEWORKS,
  [CHOICE.LIBRARY]: CLI.LATER_GROUP.LIBRARIES,
  [CHOICE.ORM]: CLI.LATER_GROUP.DATABASES,
  [CHOICE.PROVIDER]: CLI.LATER_GROUP.DATABASES,
  [CHOICE.RUNTIME]: CLI.LATER_GROUP.RUNTIMES,
}

const LATER_GROUPS: readonly CliLaterGroup[] = [
  CLI.LATER_GROUP.LIBRARIES,
  CLI.LATER_GROUP.FRAMEWORKS,
  CLI.LATER_GROUP.DATABASES,
  CLI.LATER_GROUP.HOSTING,
  CLI.LATER_GROUP.RUNTIMES,
  CLI.LATER_GROUP.OTHER,
]

const laterGroupOf = ([choiceId]: Stack["answer"]): CliLaterGroup => LATER_GROUP_OF[choiceId] ?? CLI.LATER_GROUP.OTHER

export const cliLaterGroups = (): readonly { readonly answers: readonly Stack["answer"][]; readonly group: CliLaterGroup }[] => {
  const later = STACK_ANSWERS.filter((answer) => !isSupported(answer) && !CLI.NEXT.flat().some(isAnswer(answer)))

  return LATER_GROUPS.map((group) => ({ answers: later.filter((answer) => laterGroupOf(answer) === group), group })).filter(
    ({ answers }) => answers.length > 0,
  )
}
