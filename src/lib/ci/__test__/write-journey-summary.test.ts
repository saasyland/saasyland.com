import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { PLAYWRIGHT } from "~/src/integrations/playwright/playwright.constants"
import { playwrightZodSchemas } from "~/src/integrations/playwright/playwright.zod"

import { CI } from "~/src/modules/_core/constants/ci"

import { journeySummary, missingReport, writeJourneySummary } from "~/src/lib/ci/write-journey-summary"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"

const CORE = "Core: pays in the Polar sandbox"
const UPGRADE = "Core to Complete: pays the difference in the Polar sandbox"
const STATS = { duration: 125_400, expected: 1, flaky: 0, skipped: 0, unexpected: 1 }
const COLOURED_ERROR = "\u001B[31mError: Resend did not return the email\u001B[39m\n    at inbox.ts:40"

const passed = { results: [{ duration: 61_200 }], status: PLAYWRIGHT.OUTCOME.EXPECTED }
const failed = { results: [{ duration: 64_100, error: { message: COLOURED_ERROR } }], status: PLAYWRIGHT.OUTCOME.UNEXPECTED }

const summaryOf = (report: object): string => journeySummary(playwrightZodSchemas.report.parse(report))

describe(journeySummary, () => {
  it("counts the outcomes and lists each test with its result and duration, from nested suites too", () => {
    const summary = summaryOf({
      stats: STATS,
      suites: [{ specs: [{ tests: [passed], title: CORE }], suites: [{ specs: [{ tests: [failed], title: UPGRADE }] }] }],
    })

    expect(summary).toContain(`${CI.JOURNEY.SUMMARY_TITLE}\n\n1 passed, 1 failed, 0 flaky, 0 skipped in 125 s.`)
    expect(summary).toContain(`| ${CORE} | passed | 61 s |`)
    expect(summary).toContain(`| ${UPGRADE} | failed | 64 s |`)
  })

  it("prints the error of each failed test without its terminal colours", () => {
    const summary = summaryOf({ stats: STATS, suites: [{ specs: [{ tests: [failed], title: UPGRADE }] }] })

    expect(summary).toContain(`### ${UPGRADE}\n\n\`\`\`text\nError: Resend did not return the email\n    at inbox.ts:40\n\`\`\``)
    expect(summary).not.toContain("\u001B[")
  })

  it("prints the errors that stopped the run before any test, such as missing settings", () => {
    const summary = summaryOf({
      errors: [{ message: "Error: Set POLAR_ACCESS_TOKEN in .env.preview or the environment to run the journey." }],
      stats: { ...STATS, expected: 0, unexpected: 0 },
      suites: [],
    })

    expect(summary).toContain("### Run error\n\n```text\nError: Set POLAR_ACCESS_TOKEN")
    expect(summary).not.toContain("| Test |")
  })

  it("labels the flaky and skipped tests and refuses a status that Playwright's report never writes", () => {
    const flaky = { results: [{ duration: 2000, error: {} }, { duration: 3000 }], status: PLAYWRIGHT.OUTCOME.FLAKY }
    const skipped = { results: [], status: PLAYWRIGHT.OUTCOME.SKIPPED }
    const summary = summaryOf({ stats: STATS, suites: [{ specs: [{ tests: [flaky, skipped], title: CORE }] }] })

    expect(summary).toContain(`| ${CORE} | flaky | 5 s |\n| ${CORE} | skipped | 0 s |`)
    expect(() => summaryOf({ stats: STATS, suites: [{ specs: [{ tests: [{ results: [], status: "timedOut" }], title: CORE }] }] })).toThrow(
      zod.ZodError,
    )
  })
})

describe(missingReport, () => {
  it("says that the run wrote no report", () => {
    expect(missingReport("playwright-report/journey.json")).toBe(
      `${CI.JOURNEY.SUMMARY_TITLE}\n\nThe journey wrote no report to playwright-report/journey.json; its log says why.`,
    )
  })
})

describe(writeJourneySummary, () => {
  it("writes the summary of the report the journey wrote", () => {
    const output = captureProgramOutput()
    const report = { stats: STATS, suites: [{ specs: [{ tests: [passed], title: CORE }] }] }
    const path = join(createContentDirectory({ "journey.json": report }), "journey.json")

    withScriptArguments([path])
    writeJourneySummary()

    expect(output.stdout()).toBe(`${summaryOf(report)}\n`)
    expect(output.stdout()).toContain(`| ${CORE} | passed | 61 s |`)
  })

  it("says that the journey wrote no report when the file is missing", () => {
    const output = captureProgramOutput()
    const path = join(createContentDirectory({}), "journey.json")

    withScriptArguments([path])
    writeJourneySummary()

    expect(output.stdout()).toBe(`${missingReport(path)}\n`)
  })

  it("refuses to run without the path of the report", () => {
    withScriptArguments([])

    expect(() => {
      writeJourneySummary()
    }).toThrow(zod.ZodError)
  })
})
