import {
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
  TENANCY,
} from "@saasyland/stack"
import { describe, expect, it } from "vite-plus/test"

import { CLI } from "~/src/modules/_core/constants/cli"

import {
  cliArrivingPairs,
  cliArrivingWith,
  cliCommand,
  cliDependencies,
  cliGeneratedAnswers,
  cliLaterGroups,
  cliNextSteps,
  resolveCliAnswers,
} from "~/src/lib/cli/cli"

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

describe("the answers of the CLI", () => {
  it("runs each command with npx from the release channel of the CLI", () => {
    expect(cliCommand(CLI.COMMAND.WHOAMI)).toBe(`${CLI.PACKAGE_MANAGER.NPM.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.WHOAMI}`)
  })

  it("opens on the answers init --yes resolves, and re-resolves only the answers a changed answer rules out", () => {
    expect(resolveCliAnswers({ selection: {}, supported: CLI.TEMPLATE_SUPPORT.choices })).toStrictEqual(INIT_YES_ANSWERS)
    expect(
      resolveCliAnswers({ selection: { ...INIT_YES_ANSWERS, deployment: DEPLOYMENT.VERCEL }, supported: CLI.TEMPLATE_SUPPORT.choices }),
    ).toStrictEqual({
      ...INIT_YES_ANSWERS,
      database: DATABASE.POSTGRES,
      deployment: DEPLOYMENT.VERCEL,
      provider: PROVIDER.NEON,
    })
  })

  it("names the answers an option is not generated with yet, from the arriving rules of the templates", () => {
    expect(cliArrivingWith([CHOICE.ORM, ORM.PRISMA])).toStrictEqual([[CHOICE.DEPLOYMENT, DEPLOYMENT.SELF]])
    expect(cliArrivingWith([CHOICE.DEPLOYMENT, DEPLOYMENT.SELF])).toStrictEqual([[CHOICE.ORM, ORM.PRISMA]])
    expect(cliArrivingWith([CHOICE.BILLING, BILLING.POLAR])).toStrictEqual([])
    expect(cliArrivingPairs()).toStrictEqual([
      [
        [CHOICE.DEPLOYMENT, DEPLOYMENT.SELF],
        [CHOICE.ORM, ORM.PRISMA],
      ],
    ])
  })

  it("lists the answers the templates generate for a question, extras included", () => {
    expect(cliGeneratedAnswers(CHOICE.BILLING)).toStrictEqual([
      [CHOICE.BILLING, BILLING.POLAR],
      [CHOICE.BILLING, BILLING.STRIPE],
      [CHOICE.BILLING, BILLING.NONE],
    ])
    expect(cliGeneratedAnswers(CHOICE_GROUP.EXTRAS)).toStrictEqual([[CHOICE_GROUP.EXTRAS, EXTRA.REALTIME]])
  })

  it("groups the generated answers that need another question answered, naming a whole question when every answer of it needs it", () => {
    expect(cliDependencies()).toStrictEqual([
      { answers: [[CHOICE_GROUP.EXTRAS, EXTRA.REALTIME]], needs: CHOICE.AUTH, questions: [CHOICE.BILLING] },
    ])
  })

  it("leaves for later every option that is neither generated nor next, grouped by kind in a fixed order", () => {
    const groups = cliLaterGroups()
    const later = groups.flatMap(({ answers }) => answers)

    expect(groups.map(({ group }) => group)).toStrictEqual([
      CLI.LATER_GROUP.LIBRARIES,
      CLI.LATER_GROUP.FRAMEWORKS,
      CLI.LATER_GROUP.DATABASES,
      CLI.LATER_GROUP.HOSTING,
      CLI.LATER_GROUP.RUNTIMES,
      CLI.LATER_GROUP.OTHER,
    ])
    expect(later).toContainEqual([CHOICE.FRAMEWORK, FRAMEWORK.NEXT])
    expect(later).toContainEqual([CHOICE.PROVIDER, PROVIDER.NEON])
    expect(later).toContainEqual([CHOICE.TENANCY, TENANCY.MULTI])
    expect(later).not.toContainEqual([CHOICE.ORM, ORM.PRISMA])
    expect(later).not.toContainEqual([CHOICE.EMAIL, EMAIL.NONE])

    for (const [choiceId, optionId] of CLI.NEXT.flat()) {
      expect(later).not.toContainEqual([choiceId, optionId])
    }
  })

  it("splits each coming step into the answers it adds and the questions it leaves unanswered", () => {
    expect(cliNextSteps()).toStrictEqual([
      { answers: [[CHOICE.DATABASE, CLI.UPCOMING_OPTION.MONGODB]], withoutChoices: [] },
      { answers: [[CHOICE_GROUP.EXTRAS, EXTRA.COURSES]], withoutChoices: [] },
      { answers: [], withoutChoices: [CHOICE.EMAIL, CHOICE.CONTENT] },
    ])
  })
})
