import { describe, expect, it } from "vite-plus/test"

import { BRANCH_RULES, PASSED_CHECK_RUNS, REQUIRED_CHECK, REQUIRED_CHECKS } from "~/src/platform/__test__/fixtures/commit-checks.fixture"
import { isTested, requiredChecksOf, testedReport, untestedChecks } from "~/src/platform/commit-checks"

import { GITHUB_CHECK_CONCLUSION } from "~/src/integrations/github/github.constants"

describe("requiredChecksOf", () => {
  it("reads the status checks the branch rules require and skips every other rule", () => {
    expect(requiredChecksOf(BRANCH_RULES)).toStrictEqual(REQUIRED_CHECKS)
  })

  it("finds no required check in rules that have none", () => {
    expect(requiredChecksOf([{ type: "deletion" }])).toStrictEqual([])
  })
})

describe("isTested", () => {
  it("counts a commit as tested when every required check passed on it, whatever else ran", () => {
    const checkRuns = [...PASSED_CHECK_RUNS, { conclusion: GITHUB_CHECK_CONCLUSION.FAILURE, name: "Analyze (actions)" }]

    expect(isTested({ checkRuns, required: REQUIRED_CHECKS })).toBe(true)
    expect(untestedChecks({ checkRuns, required: REQUIRED_CHECKS })).toStrictEqual([])
  })

  it.each([
    { checkRuns: PASSED_CHECK_RUNS.filter(({ name }) => name !== REQUIRED_CHECK.E2E), state: "has not run" },
    {
      checkRuns: [...PASSED_CHECK_RUNS.filter(({ name }) => name !== REQUIRED_CHECK.E2E), { conclusion: null, name: REQUIRED_CHECK.E2E }],
      state: "is still running",
    },
    {
      checkRuns: [
        ...PASSED_CHECK_RUNS.filter(({ name }) => name !== REQUIRED_CHECK.E2E),
        { conclusion: GITHUB_CHECK_CONCLUSION.SKIPPED, name: REQUIRED_CHECK.E2E },
      ],
      state: "was skipped",
    },
    {
      checkRuns: [
        ...PASSED_CHECK_RUNS.filter(({ name }) => name !== REQUIRED_CHECK.E2E),
        { conclusion: GITHUB_CHECK_CONCLUSION.FAILURE, name: REQUIRED_CHECK.E2E },
      ],
      state: "failed",
    },
  ])("does not count a commit as tested when a required check $state", ({ checkRuns }) => {
    expect(isTested({ checkRuns, required: REQUIRED_CHECKS })).toBe(false)
    expect(untestedChecks({ checkRuns, required: REQUIRED_CHECKS })).toStrictEqual([REQUIRED_CHECK.E2E])
  })

  it("counts no commit as tested when the rules require no check", () => {
    expect(isTested({ checkRuns: PASSED_CHECK_RUNS, required: [] })).toBe(false)
  })
})

describe("testedReport", () => {
  it("names the checks a tested commit passed", () => {
    expect(testedReport({ checkRuns: PASSED_CHECK_RUNS, required: REQUIRED_CHECKS })).toBe(
      `The commit passed every check that main requires: ${REQUIRED_CHECKS.join(", ")}.`,
    )
  })

  it("names the required checks a commit has not passed", () => {
    expect(testedReport({ checkRuns: [], required: [REQUIRED_CHECK.VERIFY, REQUIRED_CHECK.E2E] })).toBe(
      `The commit has not passed ${REQUIRED_CHECK.VERIFY}, ${REQUIRED_CHECK.E2E}, which main requires.`,
    )
  })

  it("explains why no commit counts as tested without required checks", () => {
    expect(testedReport({ checkRuns: PASSED_CHECK_RUNS, required: [] })).toBe(
      "The rules of main require no status check, so no commit counts as tested.",
    )
  })
})
