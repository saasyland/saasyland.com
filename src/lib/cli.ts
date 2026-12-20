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

import { CLI_EXEC, CLI_LATER_GROUP, CLI_NEXT, CLI_TEMPLATE_SUPPORT, type CliCommand } from "~/src/data/cli"

export const cliCommand = (command: CliCommand): string => `${CLI_EXEC} ${command}`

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

  return CLI_TEMPLATE_SUPPORT.arriving
    .filter((rule) => ruleAnswers(rule).some(isAnswer(answer)))
    .flatMap((rule) => ruleAnswers(rule).filter(([choiceId]) => choiceId !== answeredChoiceId))
}

const STACK_OPTIONS: readonly (readonly [string, Stack["option"]])[] = [
  ...STACK_CHOICES.flatMap((choice) => choice.options.map((option) => [choice.id, option] as const)),
  ...STACK_EXTRAS.map((extra) => [CHOICE_GROUP.EXTRAS, extra] as const),
]

const STACK_ANSWERS: readonly Stack["answer"][] = STACK_OPTIONS.map(([choiceId, option]) => [choiceId, option.id])

const SUPPORTED_ANSWERS: readonly Stack["answer"][] = [
  ...ruleAnswers(CLI_TEMPLATE_SUPPORT.choices),
  ...CLI_TEMPLATE_SUPPORT.extras.map((extra): Stack["answer"] => [CHOICE_GROUP.EXTRAS, extra]),
]

const isSupported = (answer: Stack["answer"]): boolean => SUPPORTED_ANSWERS.some(isAnswer(answer))

export const cliGeneratedAnswers = (choiceId: string): readonly Stack["answer"][] =>
  SUPPORTED_ANSWERS.filter(([answerChoiceId]) => answerChoiceId === choiceId)

export const cliArrivingPairs = (): readonly (readonly Stack["answer"][])[] =>
  CLI_TEMPLATE_SUPPORT.arriving.map((rule) => ruleAnswers(rule))

export interface CliNextStep {
  readonly answers: readonly Stack["answer"][]
  readonly withoutChoices: readonly string[]
}

export const cliNextSteps = (): readonly CliNextStep[] =>
  CLI_NEXT.map((step) => ({
    answers: step.filter(([, optionId]) => optionId !== NONE),
    withoutChoices: step.filter(([, optionId]) => optionId === NONE).map(([choiceId]) => choiceId),
  }))

export interface CliDependency {
  readonly answers: readonly Stack["answer"][]
  readonly needs: string
  readonly questions: readonly string[]
}

const isWholeQuestion = ({ choiceId, subjects }: { readonly choiceId: string; readonly subjects: readonly Stack["answer"][] }): boolean => {
  const generated = cliGeneratedAnswers(choiceId)

  return (
    generated.some(([, optionId]) => optionId === NONE) &&
    generated.every(([, optionId]) => optionId === NONE || subjects.some(isAnswer([choiceId, optionId])))
  )
}

export const cliDependencies = (): readonly CliDependency[] => {
  const needed = STACK_OPTIONS.filter(([choiceId, option]) => isSupported([choiceId, option.id])).flatMap(([choiceId, option]) =>
    Object.entries(option.unavailableWhen ?? {})
      .filter(([, optionIds]) => optionIds.includes(NONE))
      .map(([needs]) => ({ needs, subject: [choiceId, option.id] satisfies Stack["answer"] })),
  )

  return [...new Set(needed.map(({ needs }) => needs))].map((needs) => {
    const subjects = needed.filter((entry) => entry.needs === needs).map(({ subject }) => subject)
    const questions = new Set(subjects.map(([choiceId]) => choiceId).filter((choiceId) => isWholeQuestion({ choiceId, subjects })))

    return { answers: subjects.filter(([choiceId]) => !questions.has(choiceId)), needs, questions: [...questions] }
  })
}

type CliLaterGroup = (typeof CLI_LATER_GROUP)[keyof typeof CLI_LATER_GROUP]

const LATER_GROUP_OF: Readonly<Record<string, CliLaterGroup>> = {
  [CHOICE.DATABASE]: CLI_LATER_GROUP.DATABASES,
  [CHOICE.DEPLOYMENT]: CLI_LATER_GROUP.HOSTING,
  [CHOICE.FRAMEWORK]: CLI_LATER_GROUP.FRAMEWORKS,
  [CHOICE.LIBRARY]: CLI_LATER_GROUP.LIBRARIES,
  [CHOICE.ORM]: CLI_LATER_GROUP.DATABASES,
  [CHOICE.PROVIDER]: CLI_LATER_GROUP.DATABASES,
  [CHOICE.RUNTIME]: CLI_LATER_GROUP.RUNTIMES,
}

const LATER_GROUPS: readonly CliLaterGroup[] = [
  CLI_LATER_GROUP.LIBRARIES,
  CLI_LATER_GROUP.FRAMEWORKS,
  CLI_LATER_GROUP.DATABASES,
  CLI_LATER_GROUP.HOSTING,
  CLI_LATER_GROUP.RUNTIMES,
  CLI_LATER_GROUP.OTHER,
]

const laterGroupOf = ([choiceId]: Stack["answer"]): CliLaterGroup => LATER_GROUP_OF[choiceId] ?? CLI_LATER_GROUP.OTHER

export const cliLaterGroups = (): readonly { readonly answers: readonly Stack["answer"][]; readonly group: CliLaterGroup }[] => {
  const later = STACK_ANSWERS.filter((answer) => !isSupported(answer) && !CLI_NEXT.flat().some(isAnswer(answer)))

  return LATER_GROUPS.map((group) => ({ answers: later.filter((answer) => laterGroupOf(answer) === group), group })).filter(
    ({ answers }) => answers.length > 0,
  )
}
