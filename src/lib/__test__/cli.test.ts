import {
  API,
  ARCHITECTURE,
  AUTH,
  BILLING,
  CHOICE,
  CHOICE_GROUP,
  CONTENT,
  DATABASE,
  DEPLOYMENT,
  EMAIL,
  EXTRA,
  FRAMEWORK,
  LIBRARY,
  ORM,
  PROVIDER,
  RUNTIME,
  STACK_CHOICES,
  STACK_EXTRAS,
  type Stack,
  TENANCY,
} from "@saasyland/stack"
import { TESTED_STACK, TESTED_STACKS } from "@saasyland/stack/cli"
import { expect, it } from "vite-plus/test"

import { CLI_ARRIVING_OPTIONS, CLI_COMMAND, CLI_PACKAGE_SPEC, CLI_TEMPLATE_SUPPORT, PACKAGE_MANAGER } from "~/src/data/cli"
import { FEATURE_STATUS } from "~/src/data/navigation.constants"

import {
  cliAnswersOf,
  cliArrivingConflict,
  cliArrivingWith,
  cliCommand,
  cliOptionStatus,
  cliTestedAnswers,
  cliUnavailableWith,
  resolveCliAnswers,
} from "~/src/lib/cli"

const INIT_YES_ANSWERS = {
  architecture: ARCHITECTURE.MONOLITH,
  auth: AUTH.BETTER_AUTH,
  billing: BILLING.POLAR,
  content: CONTENT.MDX,
  database: DATABASE.SQLITE,
  deployment: DEPLOYMENT.CLOUDFLARE,
  email: EMAIL.RESEND,
  [CHOICE_GROUP.EXTRAS]: [],
  framework: FRAMEWORK.TANSTACK,
  library: LIBRARY.REACT,
  orm: ORM.DRIZZLE,
  provider: PROVIDER.D1,
  runtime: RUNTIME.NODE,
  tenancy: TENANCY.SINGLE,
}

const SPLIT: Stack["answer"] = [CHOICE.ARCHITECTURE, ARCHITECTURE.SPLIT]

const OPTIONS: readonly (readonly [string, Stack["option"]])[] = [
  ...STACK_CHOICES.flatMap((choice) => choice.options.map((option): readonly [string, Stack["option"]] => [choice.id, option])),
  ...STACK_EXTRAS.map((extra): readonly [string, Stack["option"]] => [CHOICE_GROUP.EXTRAS, extra]),
]

const optionOf = (choiceId: string, optionId: string): Stack["option"] => {
  const found = OPTIONS.find(([questionId, option]) => questionId === choiceId && option.id === optionId)

  if (found === undefined) {
    throw new Error(`${choiceId} has no option ${optionId}`)
  }

  return found[1]
}

it("runs each command with npx from the release channel of the CLI", () => {
  expect(cliCommand(CLI_COMMAND.WHOAMI)).toBe(`${PACKAGE_MANAGER.NPM.exec} ${CLI_PACKAGE_SPEC} ${CLI_COMMAND.WHOAMI}`)
})

it("opens on the answers init --yes resolves, and re-resolves only the answers a changed answer rules out", () => {
  expect(resolveCliAnswers({}, CLI_TEMPLATE_SUPPORT.choices)).toStrictEqual(INIT_YES_ANSWERS)
  expect(resolveCliAnswers({ ...INIT_YES_ANSWERS, deployment: DEPLOYMENT.VERCEL }, CLI_TEMPLATE_SUPPORT.choices)).toStrictEqual({
    ...INIT_YES_ANSWERS,
    database: DATABASE.POSTGRES,
    deployment: DEPLOYMENT.VERCEL,
    provider: PROVIDER.NEON,
  })
})

it("lists the answers of a stack in the order of the questions, its extras last", () => {
  expect(
    cliAnswersOf({ [CHOICE.EMAIL]: EMAIL.PLUNK, [CHOICE.ARCHITECTURE]: ARCHITECTURE.SPLIT, [CHOICE_GROUP.EXTRAS]: [EXTRA.REALTIME] }),
  ).toStrictEqual([SPLIT, [CHOICE.EMAIL, EMAIL.PLUNK], [CHOICE_GROUP.EXTRAS, EXTRA.REALTIME]])
  expect(cliAnswersOf({})).toStrictEqual([])
})

it("marks an option the templates generate as available, one the CLI builds next as arriving, and every other one as planned", () => {
  expect(cliOptionStatus(SPLIT)).toBe(FEATURE_STATUS.AVAILABLE)
  expect(cliOptionStatus([CHOICE_GROUP.EXTRAS, EXTRA.REALTIME])).toBe(FEATURE_STATUS.AVAILABLE)
  expect(CLI_ARRIVING_OPTIONS.map((answer) => cliOptionStatus(answer))).toStrictEqual(
    CLI_ARRIVING_OPTIONS.map(() => FEATURE_STATUS.ARRIVING),
  )
  expect(cliOptionStatus([CHOICE.FRAMEWORK, FRAMEWORK.NEXT])).toBe(FEATURE_STATUS.PLANNED)
})

it("names the answers an option is not generated with yet, from the arriving rules of the templates", () => {
  expect(cliArrivingWith([CHOICE.BILLING, BILLING.STRIPE])).toStrictEqual([SPLIT])
  expect(cliArrivingWith(SPLIT)).toEqual(
    expect.arrayContaining([
      [CHOICE.BILLING, BILLING.STRIPE],
      [CHOICE_GROUP.EXTRAS, EXTRA.REALTIME],
    ]),
  )
  expect(cliArrivingWith(SPLIT)).not.toContainEqual(SPLIT)
  expect(cliArrivingWith([CHOICE.BILLING, BILLING.POLAR])).toStrictEqual([])
})

it("names the answers that rule an option out, from its unavailableWhen rule", () => {
  expect(cliUnavailableWith(optionOf(CHOICE.PROVIDER, PROVIDER.D1))).toStrictEqual([[CHOICE.DEPLOYMENT, DEPLOYMENT.SELF]])
  expect(cliUnavailableWith(optionOf(CHOICE_GROUP.EXTRAS, EXTRA.REALTIME))).toStrictEqual([[CHOICE.AUTH, AUTH.NONE]])
  expect(cliUnavailableWith(optionOf(CHOICE.ORM, ORM.PRISMA))).toStrictEqual([])
})

it("names the chosen answers an option waits for, among the questions and the extras", () => {
  const split = { ...INIT_YES_ANSWERS, [CHOICE.API]: API.HONO, [CHOICE.ARCHITECTURE]: ARCHITECTURE.SPLIT }

  expect(cliArrivingConflict(split, [CHOICE.BILLING, BILLING.STRIPE])).toStrictEqual([SPLIT])
  expect(cliArrivingConflict({ ...INIT_YES_ANSWERS, [CHOICE_GROUP.EXTRAS]: [EXTRA.REALTIME] }, SPLIT)).toStrictEqual([
    [CHOICE_GROUP.EXTRAS, EXTRA.REALTIME],
  ])
  expect(cliArrivingConflict(INIT_YES_ANSWERS, [CHOICE.BILLING, BILLING.STRIPE])).toStrictEqual([])
})

it("lists every answer of the stack init --yes generates, and only the changed answers of every other tested stack", () => {
  expect(cliTestedAnswers(TESTED_STACKS[TESTED_STACK.WEBSITE].answers)).toStrictEqual(cliAnswersOf(INIT_YES_ANSWERS))
  expect(cliTestedAnswers(TESTED_STACKS[TESTED_STACK.SELF_HOSTED].answers)).toStrictEqual([
    [CHOICE.DEPLOYMENT, DEPLOYMENT.SELF],
    [CHOICE.PROVIDER, PROVIDER.FILE],
    [CHOICE_GROUP.EXTRAS, EXTRA.REALTIME],
  ])
  expect(cliTestedAnswers(TESTED_STACKS[TESTED_STACK.NO_AUTH].answers)).toStrictEqual([
    [CHOICE.AUTH, AUTH.NONE],
    [CHOICE.BILLING, BILLING.NONE],
  ])
})
