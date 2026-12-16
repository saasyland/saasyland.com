import { spawn } from "node:child_process"
import { readFileSync } from "node:fs"
import process from "node:process"
import * as zod from "zod"

import { AFFILIATES_FLOWS } from "../e2e/data/affiliates.flows.ts"
import { ANALYTICS_FLOWS } from "../e2e/data/analytics.flows.ts"
import { AUTH_FLOWS } from "../e2e/data/auth.flows.ts"
import { BILLING_FLOWS } from "../e2e/data/billing.flows.ts"
import { CATALOGUE_FLOWS } from "../e2e/data/catalogue.flows.ts"
import { CONTENT_FLOWS } from "../e2e/data/content.flows.ts"
import { CORE_FLOWS } from "../e2e/data/core.flows.ts"
import { COURSES_FLOWS } from "../e2e/data/courses.flows.ts"
import { FLOW_STATUS, type Flow, type FlowTest } from "../e2e/data/flows.ts"
import { LEGAL_FLOWS } from "../e2e/data/legal.flows.ts"
import { LICENSE_FLOWS } from "../e2e/data/license.flows.ts"
import { NEWSLETTER_FLOWS } from "../e2e/data/newsletter.flows.ts"
import { PAGE_BUILDER_FLOWS } from "../e2e/data/page-builder.flows.ts"
import { PAYMENTS_FLOWS } from "../e2e/data/payments.flows.ts"
import { POST_EDITOR_FLOWS } from "../e2e/data/post-editor.flows.ts"
import { PRODUCTS_FLOWS } from "../e2e/data/products.flows.ts"
import { TEAM_FLOWS } from "../e2e/data/team.flows.ts"
import { PLAYWRIGHT_CONFIG_DIRECTORY } from "../e2e/playwright.config.ts"
import { PACKAGE_EXECUTABLE, packageExecutable } from "../src/platform/executables.ts"
import { FAILURE_EXIT_CODE } from "./run-command.ts"

const PULL_REQUEST_PROJECT = "chromium"
const JOURNEY_SPEC = "e2e/deployed/journey.spec.ts"

export const TITLE_SEPARATOR = " › "

export const EXPECTED_STATUS = {
  FAILED: "failed",
  INTERRUPTED: "interrupted",
  PASSED: "passed",
  SKIPPED: "skipped",
  TIMED_OUT: "timedOut",
} as const

export const FLOWS: readonly Flow[] = [
  ...AFFILIATES_FLOWS,
  ...ANALYTICS_FLOWS,
  ...AUTH_FLOWS,
  ...BILLING_FLOWS,
  ...CATALOGUE_FLOWS,
  ...CONTENT_FLOWS,
  ...CORE_FLOWS,
  ...COURSES_FLOWS,
  ...LEGAL_FLOWS,
  ...LICENSE_FLOWS,
  ...NEWSLETTER_FLOWS,
  ...PAGE_BUILDER_FLOWS,
  ...PAYMENTS_FLOWS,
  ...POST_EDITOR_FLOWS,
  ...PRODUCTS_FLOWS,
  ...TEAM_FLOWS,
]

const listedTestSchema = zod.object({ expectedStatus: zod.enum(EXPECTED_STATUS) })

const listedSpecSchema = zod.object({ file: zod.string(), tests: zod.array(listedTestSchema), title: zod.string() })

const listedSuiteSchema = zod.object({
  specs: zod.array(listedSpecSchema),
  get suites() {
    return zod.array(listedSuiteSchema).optional()
  },
  title: zod.string(),
})

const listingErrorSchema = zod.object({ message: zod.string() })

const listingSchema = zod.object({ errors: zod.array(listingErrorSchema), suites: zod.array(listedSuiteSchema) })

type ListedSuite = zod.infer<typeof listedSuiteSchema>

export interface BrowserTest extends FlowTest {
  readonly skipped: boolean
}

interface FlowCheck {
  readonly flows: readonly Flow[]
  readonly journey: string
  readonly tests: readonly BrowserTest[]
}

const testsOf = (suite: ListedSuite, path: readonly string[]): BrowserTest[] => [
  ...suite.specs.map(({ file, tests, title }) => ({
    skipped: tests.every(({ expectedStatus }) => expectedStatus === EXPECTED_STATUS.SKIPPED),
    spec: file,
    title: [...path, title].join(TITLE_SEPARATOR),
  })),
  ...(suite.suites ?? []).flatMap((child) => testsOf(child, [...path, child.title])),
]

export const parseBrowserTests = (json: string): BrowserTest[] => {
  const { errors, suites } = listingSchema.parse(JSON.parse(json))

  if (errors.length > 0) {
    throw new Error(`Playwright could not list the browser suite: ${errors.map(({ message }) => message).join("; ")}`)
  }

  return suites.flatMap((suite) => testsOf(suite, []))
}

export const readBrowserTestList = (): Promise<string> => {
  const { promise, resolve } = Promise.withResolvers<string>()
  const chunks: string[] = []
  const listing = spawn(
    packageExecutable(PACKAGE_EXECUTABLE.VP),
    [
      "exec",
      "playwright",
      "test",
      "--config",
      PLAYWRIGHT_CONFIG_DIRECTORY,
      "--list",
      "--reporter=json",
      `--project=${PULL_REQUEST_PROJECT}`,
    ],
    {
      stdio: ["ignore", "pipe", "ignore"],
    },
  )
  const finish = (): void => {
    resolve(chunks.join(""))
  }
  listing.stdout.setEncoding("utf8").on("data", (chunk: string) => {
    chunks.push(chunk)
  })
  listing.on("error", finish)
  listing.on("close", finish)
  return promise
}

export const listBrowserTests = async (): Promise<BrowserTest[]> => parseBrowserTests(await readBrowserTestList())

export const testLabel = ({ spec, title }: FlowTest): string => `${spec}${TITLE_SEPARATOR}${title}`

const testProblems = (id: string, references: readonly FlowTest[], listed: ReadonlyMap<string, BrowserTest>): string[] =>
  references.flatMap((reference) => {
    const test = listed.get(testLabel(reference))

    if (test === undefined) {
      return [`${id}: ${reference.spec} has no test "${reference.title}"`]
    }

    return test.skipped ? [`${id}: "${reference.title}" in ${reference.spec} is skipped`] : []
  })

const referencesOf = (flow: Flow): readonly FlowTest[] => ("tests" in flow ? flow.tests : [])

const reasonProblems = (flow: Flow): string[] => {
  if (flow.status === FLOW_STATUS.COVERED || flow.reason.trim().length > 0) {
    return []
  }

  return [`${flow.id}: a ${flow.status} flow says why in its reason`]
}

const journeyProblems = (flow: Flow, journey: string): string[] => {
  if (!("journey" in flow) || journey.includes(`test.step(${JSON.stringify(flow.journey)}`)) {
    return []
  }

  return [`${flow.id}: ${JOURNEY_SPEC} has no step "${flow.journey}"`]
}

export const flowProblems = ({ flows, journey, tests }: FlowCheck): string[] => {
  const listed = new Map(tests.map((test) => [testLabel(test), test]))
  const ids = flows.map(({ id }) => id)
  const repeated = new Set(ids.filter((id, index) => ids.indexOf(id) !== index))

  return [
    ...[...repeated].map((id) => `${id}: more than one flow has this id`),
    ...flows.flatMap((flow) => [
      ...testProblems(flow.id, referencesOf(flow), listed),
      ...reasonProblems(flow),
      ...journeyProblems(flow, journey),
    ]),
  ]
}

export const readJourney = (): string => readFileSync(JOURNEY_SPEC, "utf8")

if (import.meta.main) {
  const problems = flowProblems({ flows: FLOWS, journey: readJourney(), tests: await listBrowserTests() })

  if (problems.length > 0) {
    console.error(problems.join("\n"))
    process.exitCode = FAILURE_EXIT_CODE
  }
}
