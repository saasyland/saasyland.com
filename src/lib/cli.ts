import { CHOICE_GROUP, STACK_CHOICES, type Stack, isOptionLegal, optionCoverage, resolveAnswers, stackZodSchemas } from "@saasyland/stack"

import { CLI_ARRIVING_OPTIONS, CLI_EXEC, CLI_GENERATION, CLI_TEMPLATE_SUPPORT, type CliCommand } from "~/src/data/cli"
import { FEATURE_STATUS } from "~/src/data/navigation.constants"

export const cliCommand = (command: CliCommand): string => `${CLI_EXEC} ${command}`

const keepLegalAnswers = (selection: Stack["selection"]): Stack["selection"] => {
  const kept: Record<string, unknown> = {}
  for (const choice of STACK_CHOICES) {
    const answer = choice.options.find((option) => option.id === selection[choice.id])
    if (answer !== undefined && isOptionLegal(answer, kept)) {
      kept[choice.id] = answer.id
    }
  }
  return kept
}

export const resolveCliAnswers = (selection: Stack["selection"], supported: Stack["support"]["choices"]): Stack["partialAnswers"] =>
  stackZodSchemas.flags.out.parse(resolveAnswers(keepLegalAnswers(selection), supported))

const isAnswer =
  ([choiceId, optionId]: Stack["answer"]) =>
  (answer: Stack["answer"]): boolean =>
    answer[0] === choiceId && answer[1] === optionId

const ruleAnswers = (rule: Stack["rule"]): readonly Stack["answer"][] =>
  Object.entries(rule).flatMap(([choiceId, optionIds]) => optionIds.map((optionId): Stack["answer"] => [choiceId, optionId]))

const isSelected = (selection: Stack["selection"], [choiceId, optionId]: Stack["answer"]): boolean =>
  [selection[choiceId]].flat().includes(optionId)

export const cliAnswersOf = (answers: Stack["partialAnswers"]): readonly Stack["answer"][] => [
  ...STACK_CHOICES.flatMap(({ id }): Stack["answer"][] => {
    const optionId = answers[id]

    return optionId === undefined ? [] : [[id, optionId]]
  }),
  ...(answers.extras ?? []).map((extra): Stack["answer"] => [CHOICE_GROUP.EXTRAS, extra]),
]

export type CliOptionStatus = (typeof FEATURE_STATUS)[keyof typeof FEATURE_STATUS]

export const cliOptionStatus = (answer: Stack["answer"]): CliOptionStatus => {
  if (optionCoverage(CLI_TEMPLATE_SUPPORT, {}, answer).generated) {
    return CLI_GENERATION
  }

  return CLI_ARRIVING_OPTIONS.some(isAnswer(answer)) ? FEATURE_STATUS.ARRIVING : FEATURE_STATUS.PLANNED
}

export const cliArrivingWith = (answer: Stack["answer"]): readonly Stack["answer"][] =>
  CLI_TEMPLATE_SUPPORT.arriving
    .filter((rule) => ruleAnswers(rule).some(isAnswer(answer)))
    .flatMap((rule) => ruleAnswers(rule).filter(([choiceId]) => choiceId !== answer[0]))

export const cliUnavailableWith = (option: Stack["option"]): readonly Stack["answer"][] => ruleAnswers(option.unavailableWhen ?? {})

export const cliArrivingConflict = (selection: Stack["selection"], answer: Stack["answer"]): readonly Stack["answer"][] => {
  const { arriving = {} } = optionCoverage(CLI_TEMPLATE_SUPPORT, selection, answer)

  return ruleAnswers(arriving).filter((other) => other[0] !== answer[0] && isSelected(selection, other))
}

const DEFAULT_ANSWERS = cliAnswersOf(resolveCliAnswers({}, CLI_TEMPLATE_SUPPORT.choices))

export const cliTestedAnswers = (given: Stack["partialAnswers"]): readonly Stack["answer"][] => {
  const answers = cliAnswersOf({ ...resolveCliAnswers(given, CLI_TEMPLATE_SUPPORT.choices), [CHOICE_GROUP.EXTRAS]: given.extras ?? [] })
  const changed = answers.filter((answer) => !DEFAULT_ANSWERS.some(isAnswer(answer)))

  return changed.length === 0 ? answers : changed
}
