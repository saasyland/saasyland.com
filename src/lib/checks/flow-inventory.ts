import { spawn } from "node:child_process"
import * as zod from "zod"

import { PACKAGE_EXECUTABLE, packageExecutable } from "~/src/lib/programs/executables"

import { AFFILIATES_FLOWS } from "~/e2e/data/affiliates.flows"
import { ANALYTICS_FLOWS } from "~/e2e/data/analytics.flows"
import { AUTH_FLOWS } from "~/e2e/data/auth.flows"
import { BILLING_FLOWS } from "~/e2e/data/billing.flows"
import { CATALOGUE_FLOWS } from "~/e2e/data/catalogue.flows"
import { CONTENT_FLOWS } from "~/e2e/data/content.flows"
import { CORE_FLOWS } from "~/e2e/data/core.flows"
import { COURSES_FLOWS } from "~/e2e/data/courses.flows"
import type { Flow, FlowTest } from "~/e2e/data/flows"
import { LEGAL_FLOWS } from "~/e2e/data/legal.flows"
import { LICENSE_FLOWS } from "~/e2e/data/license.flows"
import { NEWSLETTER_FLOWS } from "~/e2e/data/newsletter.flows"
import { PAGE_BUILDER_FLOWS } from "~/e2e/data/page-builder.flows"
import { PAYMENTS_FLOWS } from "~/e2e/data/payments.flows"
import { POST_EDITOR_FLOWS } from "~/e2e/data/post-editor.flows"
import { PRODUCTS_FLOWS } from "~/e2e/data/products.flows"
import { TEAM_FLOWS } from "~/e2e/data/team.flows"
import { PLAYWRIGHT_CONFIG_DIRECTORY } from "~/e2e/playwright.config"

const PULL_REQUEST_PROJECT = "chromium"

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

export interface BrowserTest extends FlowTest {
  readonly skipped: boolean
}

const testsOf = ({
  path,
  suite,
}: {
  readonly path: readonly string[]
  readonly suite: zod.infer<typeof listedSuiteSchema>
}): BrowserTest[] => [
  ...suite.specs.map(({ file, tests, title }) => ({
    skipped: tests.every(({ expectedStatus }) => expectedStatus === EXPECTED_STATUS.SKIPPED),
    spec: file,
    title: [...path, title].join(TITLE_SEPARATOR),
  })),
  ...(suite.suites ?? []).flatMap((child) => testsOf({ path: [...path, child.title], suite: child })),
]

export const parseBrowserTests = (json: string): BrowserTest[] => {
  const { errors, suites } = listingSchema.parse(JSON.parse(json))

  const problem = errors.map(({ message }) => message).join("; ")

  if (problem !== "") {
    throw new Error(`Playwright could not list the browser suite: ${problem}`)
  }

  return suites.flatMap((suite) => testsOf({ path: [], suite }))
}

export const readBrowserTestList = (): Promise<string> => {
  const { promise, resolve } = Promise.withResolvers<string>()
  const chunks: string[] = []
  const listing = spawn(
    packageExecutable({ name: PACKAGE_EXECUTABLE.VP }),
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
