import { existsSync } from "node:fs"
import process from "node:process"
import { stripVTControlCharacters } from "node:util"
import type * as zod from "zod"

import { PLAYWRIGHT } from "~/src/integrations/playwright/playwright.constants"
import type { Playwright } from "~/src/integrations/playwright/playwright.types"
import { playwrightZodSchemas } from "~/src/integrations/playwright/playwright.zod"

import { CI } from "~/src/modules/_core/constants/ci"
import { TIME } from "~/src/modules/_core/constants/time"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { totalOf } from "~/src/lib/collections/total"
import { runProgram, scriptArguments } from "~/src/lib/programs/executables"
import { readJson } from "~/src/lib/programs/read-json"

const ERROR_LINES = 20

const OUTCOME_LABEL = {
  [PLAYWRIGHT.OUTCOME.EXPECTED]: "passed",
  [PLAYWRIGHT.OUTCOME.FLAKY]: "flaky",
  [PLAYWRIGHT.OUTCOME.SKIPPED]: "skipped",
  [PLAYWRIGHT.OUTCOME.UNEXPECTED]: "failed",
} as const

const seconds = (milliseconds: number): string => `${Math.round(milliseconds / TIME.MILLISECONDS_PER_SECOND)} s`

const errorText = (message: string): string => stripVTControlCharacters(message).trim().split("\n").slice(0, ERROR_LINES).join("\n")

const rowsOf = (
  suite: Playwright["suite"],
): {
  readonly duration: number
  readonly error: string
  readonly outcome: string
  readonly title: string
}[] => [
  ...suite.specs.flatMap(({ tests, title }) =>
    tests.map(({ results, status }) => ({
      duration: totalOf({ rows: results, value: (result) => result.duration }),
      error: errorText(results.map((result) => result.error?.message ?? "").join("\n")),
      outcome: OUTCOME_LABEL[status],
      title,
    })),
  ),
  ...suite.suites.flatMap((child) => rowsOf(child)),
]

const failureBlock = ({ error, title }: { readonly error: string; readonly title: string }): string =>
  `### ${title}\n\n\`\`\`text\n${error}\n\`\`\``

export const journeySummary = ({ errors, stats, suites }: zod.infer<typeof playwrightZodSchemas.report>): string => {
  const rows = suites.flatMap((suite) => rowsOf(suite))
  const counts = `${stats.expected} passed, ${stats.unexpected} failed, ${stats.flaky} flaky, ${stats.skipped} skipped in ${seconds(stats.duration)}.`
  const table = [
    "| Test | Result | Duration |",
    "| --- | --- | --- |",
    ...rows.map((row) => `| ${row.title} | ${row.outcome} | ${seconds(row.duration)} |`),
  ]
  const failures = rows.filter((row) => Boolean(row.error)).map((row) => failureBlock(row))
  const runErrors = errors.map(({ message }) => failureBlock({ error: errorText(message), title: "Run error" }))

  return [CI.JOURNEY.SUMMARY_TITLE, counts, ...(rows.length === 0 ? [] : [table.join("\n")]), ...failures, ...runErrors].join("\n\n")
}

export const missingReport = (path: string): string =>
  `${CI.JOURNEY.SUMMARY_TITLE}\n\nThe journey wrote no report to ${path}; its log says why.`

export const writeJourneySummary = (): void => {
  const [path] = ciZodSchemas.writeJourneySummaryArguments.parse(scriptArguments())
  const summary = existsSync(path) ? journeySummary(readJson({ path, schema: playwrightZodSchemas.report })) : missingReport(path)

  process.stdout.write(`${summary}\n`)
}

runProgram({ main: writeJourneySummary, meta: import.meta })
