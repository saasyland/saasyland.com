import { spawn } from "node:child_process"

import { PLAYWRIGHT } from "~/src/integrations/playwright/playwright.constants"
import type { Playwright } from "~/src/integrations/playwright/playwright.types"
import { playwrightZodSchemas } from "~/src/integrations/playwright/playwright.zod"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { packageExecutable } from "~/src/lib/programs/executables"

import type { E2e } from "~/e2e/e2e.types"
import { PLAYWRIGHT_CONFIG_DIRECTORY } from "~/e2e/playwright.config"

const PULL_REQUEST_PROJECT = "chromium"

const testsOf = ({
  path,
  suite,
}: {
  readonly path: readonly string[]
  readonly suite: Playwright["listedSuite"]
}): E2e["browserTest"][] => [
  ...suite.specs.map(({ file, tests, title }) => ({
    skipped: tests.every(({ expectedStatus }) => expectedStatus === PLAYWRIGHT.EXPECTED_STATUS.SKIPPED),
    spec: file,
    title: [...path, title].join(PLAYWRIGHT.TITLE_SEPARATOR),
  })),
  ...suite.suites.flatMap((child) => testsOf({ path: [...path, child.title], suite: child })),
]

export const browserTestsOf = ({ errors, suites }: Playwright["listing"]): E2e["browserTest"][] => {
  const [error] = errors

  if (error) {
    throw new Error(`Playwright could not list the browser suite: ${errors.map(({ message }) => message).join("; ")}`)
  }

  return suites.flatMap((suite) => testsOf({ path: [], suite }))
}

const printedListing = (): Promise<string> => {
  const { promise, resolve } = Promise.withResolvers<string>()
  const chunks: string[] = []
  const listing = spawn(
    packageExecutable({ name: PROGRAMS.PACKAGE.VP }),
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

export const listBrowserTests = async (): Promise<E2e["browserTest"][]> => {
  const listing = playwrightZodSchemas.listing.parse(JSON.parse(await printedListing()))

  return browserTestsOf(listing)
}

export const testLabel = ({ spec, title }: E2e["flowTest"]): string => `${spec}${PLAYWRIGHT.TITLE_SEPARATOR}${title}`
