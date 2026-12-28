import { CHOICE, STACK_CHOICES, type STACK_EXTRAS, type Stack, isOptionAvailable, isOptionVisible, optionCoverage } from "@saasyland/stack"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { cliArrivingWith, cliGeneratedAnswers } from "~/src/lib/cli/cli"

type StackExtra = (typeof STACK_EXTRAS)[number]

const GENERATED_EXTRAS = new Set<string>(CLI.TEMPLATE_SUPPORT.extras)

const LISTED_UNDER: Readonly<Record<string, string>> = { [CHOICE.FRAMEWORK]: CHOICE.LIBRARY }

export const keepCliExtras = ({
  answers,
  extras,
}: {
  readonly answers: Stack["partialAnswers"]
  readonly extras: readonly StackExtra[]
}): readonly StackExtra[] => extras.filter((extra) => GENERATED_EXTRAS.has(extra.id) && isOptionAvailable(extra, answers))

export const cliParentChoice = (choiceId: string): Stack["choice"] | undefined =>
  STACK_CHOICES.find((choice) => choice.id === LISTED_UNDER[choiceId])

export const isCliOptionRuled = (option: Stack["option"]): boolean => "unavailableWhen" in option || "visibleWhen" in option

const isListedUnder = ({
  option,
  parent,
  parentOptionIds,
}: {
  readonly option: Stack["option"]
  readonly parent: Stack["choice"]
  readonly parentOptionIds: readonly string[]
}): boolean => parentOptionIds.some((id) => isOptionVisible(option, { [parent.id]: id }))

export const cliOptionGroups = ({
  options,
  parent,
}: {
  readonly options: readonly Stack["option"][]
  readonly parent: Stack["choice"]
}): readonly {
  readonly id: string
  readonly options: readonly Stack["option"][]
  readonly shared: readonly Stack["option"][]
}[] =>
  parent.options.map(({ id }, index) => {
    const earlier = parent.options.slice(0, index).map((option) => option.id)
    const members = options.filter((option) => isListedUnder({ option, parent, parentOptionIds: [id] }))

    return {
      id,
      options: members.filter((option) => !isListedUnder({ option, parent, parentOptionIds: earlier })),
      shared: members.filter((option) => isListedUnder({ option, parent, parentOptionIds: earlier })),
    }
  })

export const cliArrivingOptions = ({
  choiceId,
  options,
}: {
  readonly choiceId: string
  readonly options: readonly Stack["option"][]
}): readonly {
  readonly arrivesWith: readonly Stack["answer"][]
  readonly option: Stack["option"]
}[] =>
  options
    .map((option) => ({ arrivesWith: cliArrivingWith([choiceId, option.id]), option }))
    .filter(({ arrivesWith }) => arrivesWith.length > 0)

export const cliOptionState = ({
  answers,
  choiceId,
  option,
}: {
  readonly answers: Stack["partialAnswers"]
  readonly choiceId: string
  readonly option: Stack["option"]
}): {
  readonly describedBy: string
  readonly isComing: boolean
  readonly isDisabled: boolean
  readonly isRuledOut: boolean
} => {
  const isComing = !cliGeneratedAnswers(choiceId).some(([, optionId]) => optionId === option.id)
  const isArriving = "arriving" in optionCoverage(CLI.TEMPLATE_SUPPORT, answers, [choiceId, option.id])
  const isHidden = !isOptionVisible(option, answers)
  const isRuledOut = !isOptionAvailable(option, answers) || (isHidden && !cliParentChoice(choiceId))
  const describedBy = [
    isComing && ELEMENT_IDS.CLI_COMING,
    isArriving && `${ELEMENT_IDS.CLI_ARRIVING}-${choiceId}-${option.id}`,
    (isRuledOut || isHidden) && `${ELEMENT_IDS.CLI_NOTE}-${choiceId}`,
  ]
    .filter((id) => typeof id === "string")
    .join(" ")

  return { describedBy, isComing, isDisabled: isComing || isArriving || isRuledOut || isHidden, isRuledOut }
}
