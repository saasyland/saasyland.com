import { CHOICE, STACK_CHOICES, type STACK_EXTRAS, type Stack, isOptionAvailable, isOptionVisible, optionCoverage } from "@saasyland/stack"

import { CLI_TEMPLATE_SUPPORT } from "~/src/data/cli"

import { cliArrivingWith, cliGeneratedAnswers } from "~/src/lib/cli/cli"

type StackExtra = (typeof STACK_EXTRAS)[number]

export interface CliOptionGroup {
  readonly id: string
  readonly options: readonly Stack["option"][]
  readonly shared: readonly Stack["option"][]
}

export interface CliArrivingOption {
  readonly arrivesWith: readonly Stack["answer"][]
  readonly option: Stack["option"]
}

export interface CliOptionState {
  readonly describedBy: string
  readonly isComing: boolean
  readonly isDisabled: boolean
  readonly isRuledOut: boolean
}

const GENERATED_EXTRAS = new Set<string>(CLI_TEMPLATE_SUPPORT.extras)

const LISTED_UNDER: Readonly<Record<string, string>> = { [CHOICE.FRAMEWORK]: CHOICE.LIBRARY }

export const keepCliExtras = ({
  answers,
  extras,
}: {
  readonly answers: Stack["partialAnswers"]
  readonly extras: readonly StackExtra[]
}): readonly StackExtra[] => extras.filter((extra) => GENERATED_EXTRAS.has(extra.id) && isOptionAvailable(extra, answers))

export const cliComingMarkId = (comingId: string): string => `${comingId}-mark`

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
}): readonly CliOptionGroup[] =>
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
}): readonly CliArrivingOption[] =>
  options
    .map((option) => ({ arrivesWith: cliArrivingWith([choiceId, option.id]), option }))
    .filter(({ arrivesWith }) => arrivesWith.length > 0)

export const cliOptionState = ({
  answers,
  choiceId,
  ids,
  option,
}: {
  readonly answers: Stack["partialAnswers"]
  readonly choiceId: string
  readonly ids: { readonly arriving: string; readonly coming: string; readonly note: string }
  readonly option: Stack["option"]
}): CliOptionState => {
  const isComing = !cliGeneratedAnswers(choiceId).some(([, optionId]) => optionId === option.id)
  const isArriving = "arriving" in optionCoverage(CLI_TEMPLATE_SUPPORT, answers, [choiceId, option.id])
  const isHidden = !isOptionVisible(option, answers)
  const isRuledOut = !isOptionAvailable(option, answers) || (isHidden && !cliParentChoice(choiceId))
  const describedBy = [isComing && ids.coming, isArriving && ids.arriving, (isRuledOut || isHidden) && ids.note]
    .filter((id) => typeof id === "string")
    .join(" ")

  return { describedBy, isComing, isDisabled: isComing || isArriving || isRuledOut || isHidden, isRuledOut }
}
