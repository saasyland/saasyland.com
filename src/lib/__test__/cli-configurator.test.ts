import {
  API,
  ARCHITECTURE,
  AUTH,
  CHOICE,
  CHOICE_GROUP,
  DEPLOYMENT,
  EXTRA,
  FRAMEWORK,
  LIBRARY,
  ORM,
  RUNTIME,
  STACK_CHOICES,
  STACK_EXTRAS,
  type Stack,
} from "@saasyland/stack"
import { describe, expect, it } from "vite-plus/test"

import { CLI_TEMPLATE_SUPPORT } from "~/src/data/cli"

import { resolveCliAnswers } from "~/src/lib/cli"
import {
  cliArrivingOptions,
  cliComingMarkId,
  cliOptionGroups,
  cliOptionState,
  cliParentChoice,
  isCliOptionRuled,
  keepCliExtras,
} from "~/src/lib/cli-configurator"

const IDS = { arriving: "arriving", coming: "coming", note: "note" }

const OPENING_ANSWERS = resolveCliAnswers({ selection: {}, supported: CLI_TEMPLATE_SUPPORT.choices })

const choiceOf = (choiceId: string): Stack["choice"] => {
  const choice = STACK_CHOICES.find((candidate) => candidate.id === choiceId)
  if (!choice) {
    throw new Error(`The stack has no ${choiceId} question`)
  }

  return choice
}

const optionOf = ({ choiceId, optionId }: { readonly choiceId: string; readonly optionId: string }): Stack["option"] => {
  const option = [...STACK_CHOICES, { id: CHOICE_GROUP.EXTRAS, options: STACK_EXTRAS }]
    .filter((question) => question.id === choiceId)
    .flatMap((question): readonly Stack["option"][] => question.options)
    .find((candidate) => candidate.id === optionId)
  if (!option) {
    throw new Error(`The ${choiceId} question has no ${optionId} option`)
  }

  return option
}

const stateOf = ({
  answers = OPENING_ANSWERS,
  choiceId,
  optionId,
}: {
  readonly answers?: Stack["partialAnswers"]
  readonly choiceId: string
  readonly optionId: string
}): ReturnType<typeof cliOptionState> => cliOptionState({ answers, choiceId, ids: IDS, option: optionOf({ choiceId, optionId }) })

describe("CLI configurator helpers", () => {
  it("keeps only the extras the templates generate and the answers allow", () => {
    const generated = STACK_EXTRAS.filter((extra) => extra.id === EXTRA.REALTIME)

    expect(keepCliExtras({ answers: OPENING_ANSWERS, extras: STACK_EXTRAS })).toStrictEqual(generated)
    expect(keepCliExtras({ answers: { ...OPENING_ANSWERS, auth: AUTH.NONE }, extras: STACK_EXTRAS })).toStrictEqual([])
  })

  it("names the coming mark after the coming legend", () => {
    expect(cliComingMarkId(IDS.coming)).toBe(`${IDS.coming}-mark`)
  })

  it("lists the frameworks under the UI library and no other question under another", () => {
    expect(cliParentChoice(CHOICE.FRAMEWORK)).toBe(choiceOf(CHOICE.LIBRARY))
    expect(cliParentChoice(CHOICE.ORM)).toBeUndefined()
  })

  it("tells a ruled option from one that every answer allows", () => {
    expect(isCliOptionRuled(optionOf({ choiceId: CHOICE.FRAMEWORK, optionId: FRAMEWORK.NEXT }))).toBe(true)
    expect(isCliOptionRuled(optionOf({ choiceId: CHOICE.API, optionId: API.HONO }))).toBe(true)
    expect(isCliOptionRuled(optionOf({ choiceId: CHOICE.ORM, optionId: ORM.DRIZZLE }))).toBe(false)
  })

  it("groups each framework under the first library it runs on and names it as shared under the later ones", () => {
    const groups = cliOptionGroups({ options: choiceOf(CHOICE.FRAMEWORK).options, parent: choiceOf(CHOICE.LIBRARY) })
    const react = groups.find((group) => group.id === LIBRARY.REACT)
    const solid = groups.find((group) => group.id === LIBRARY.SOLID)

    expect(groups.map(({ id }) => id)).toStrictEqual(choiceOf(CHOICE.LIBRARY).options.map(({ id }) => id))
    expect(react?.options.map(({ id }) => id)).toStrictEqual([FRAMEWORK.TANSTACK, FRAMEWORK.NEXT, FRAMEWORK.REACT_ROUTER])
    expect(react?.shared).toStrictEqual([])
    expect(solid?.options.map(({ id }) => id)).toStrictEqual([FRAMEWORK.SOLID_START])
    expect(solid?.shared.map(({ id }) => id)).toStrictEqual([FRAMEWORK.TANSTACK])
  })

  it("lists the options of a question that the templates do not generate with some other answer yet", () => {
    expect(cliArrivingOptions({ choiceId: CHOICE.ORM, options: choiceOf(CHOICE.ORM).options })).toStrictEqual([
      { arrivesWith: [[CHOICE.DEPLOYMENT, DEPLOYMENT.SELF]], option: optionOf({ choiceId: CHOICE.ORM, optionId: ORM.PRISMA }) },
    ])
    expect(cliArrivingOptions({ choiceId: CHOICE.AUTH, options: choiceOf(CHOICE.AUTH).options })).toStrictEqual([])
  })
})

describe("CLI configurator option state", () => {
  it("enables an option the templates generate with the current answers and describes nothing", () => {
    expect(stateOf({ choiceId: CHOICE.ORM, optionId: ORM.PRISMA })).toStrictEqual({
      describedBy: "",
      isComing: false,
      isDisabled: false,
      isRuledOut: false,
    })
  })

  it("disables an option the templates do not generate yet and points it at the coming legend", () => {
    expect(stateOf({ choiceId: CHOICE.FRAMEWORK, optionId: FRAMEWORK.NEXT })).toStrictEqual({
      describedBy: IDS.coming,
      isComing: true,
      isDisabled: true,
      isRuledOut: false,
    })
    expect(stateOf({ choiceId: CHOICE_GROUP.EXTRAS, optionId: EXTRA.COMMERCE })).toMatchObject({ isComing: true })
    expect(stateOf({ choiceId: CHOICE_GROUP.EXTRAS, optionId: EXTRA.REALTIME })).toMatchObject({ isComing: false })
  })

  it("disables an option whose combination with the current answers is arriving, without striking it through", () => {
    expect(
      stateOf({ answers: { ...OPENING_ANSWERS, deployment: DEPLOYMENT.SELF }, choiceId: CHOICE.ORM, optionId: ORM.PRISMA }),
    ).toStrictEqual({ describedBy: IDS.arriving, isComing: false, isDisabled: true, isRuledOut: false })
  })

  it("strikes through an option an answer rules out and points it at the question's note after the coming legend", () => {
    expect(
      stateOf({ answers: { ...OPENING_ANSWERS, architecture: ARCHITECTURE.MONOLITH }, choiceId: CHOICE.API, optionId: API.HONO }),
    ).toStrictEqual({ describedBy: IDS.note, isComing: false, isDisabled: true, isRuledOut: true })
    expect(stateOf({ choiceId: CHOICE.RUNTIME, optionId: RUNTIME.BUN })).toStrictEqual({
      describedBy: `${IDS.coming} ${IDS.note}`,
      isComing: true,
      isDisabled: true,
      isRuledOut: true,
    })
  })

  it("disables a framework of another library without striking it through, since its group says why", () => {
    expect(stateOf({ choiceId: CHOICE.FRAMEWORK, optionId: FRAMEWORK.NUXT })).toStrictEqual({
      describedBy: `${IDS.coming} ${IDS.note}`,
      isComing: true,
      isDisabled: true,
      isRuledOut: false,
    })
  })
})
