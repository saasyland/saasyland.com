import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import {
  RULE_TYPE,
  isTested,
  outputCommitTested,
  requiredChecksOf,
  testedReport,
  untestedChecks,
} from "~/src/platform/ci/output-commit-tested"
import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { captureProgramOutput, withScriptArguments } from "~/src/platform/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/platform/testing/lib/scripted-executable"

import { GITHUB_CHECK_CONCLUSION, GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"

vi.mock(import("~/src/platform/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const VERIFY = "Format, lint, types, i18n, tests"
const E2E = "Build and E2E / Build and E2E (chromium)"
const UPLOAD = "Worker upload / Upload preview"
const REQUIRED = [VERIFY, E2E, UPLOAD]

const RULES = [
  { type: "deletion" },
  { parameters: { merge_method: "SQUASH" }, type: "merge_queue" },
  {
    parameters: {
      required_status_checks: REQUIRED.map((context) => ({ context, integration_id: 15_368 })),
      strict_required_status_checks_policy: false,
    },
    type: RULE_TYPE.REQUIRED_STATUS_CHECKS,
  },
]

const passedAll = REQUIRED.map((name) => ({ conclusion: GITHUB_CHECK_CONCLUSION.SUCCESS, name }))

describe("requiredChecksOf", () => {
  it("reads the status checks the branch rules require and skips every other rule", () => {
    expect(requiredChecksOf(RULES)).toStrictEqual(REQUIRED)
  })

  it("finds no required check in rules that have none", () => {
    expect(requiredChecksOf([{ type: "deletion" }])).toStrictEqual([])
  })
})

describe("isTested", () => {
  it("counts a commit as tested when every required check passed on it, whatever else ran", () => {
    const checkRuns = [...passedAll, { conclusion: GITHUB_CHECK_CONCLUSION.FAILURE, name: "Analyze (actions)" }]

    expect(isTested({ checkRuns, required: REQUIRED })).toBe(true)
    expect(untestedChecks({ checkRuns, required: REQUIRED })).toStrictEqual([])
  })

  it.each([
    { checkRuns: passedAll.filter(({ name }) => name !== E2E), state: "has not run" },
    { checkRuns: [...passedAll.filter(({ name }) => name !== E2E), { conclusion: null, name: E2E }], state: "is still running" },
    {
      checkRuns: [...passedAll.filter(({ name }) => name !== E2E), { conclusion: GITHUB_CHECK_CONCLUSION.SKIPPED, name: E2E }],
      state: "was skipped",
    },
    {
      checkRuns: [...passedAll.filter(({ name }) => name !== E2E), { conclusion: GITHUB_CHECK_CONCLUSION.FAILURE, name: E2E }],
      state: "failed",
    },
  ])("does not count a commit as tested when a required check $state", ({ checkRuns }) => {
    expect(isTested({ checkRuns, required: REQUIRED })).toBe(false)
    expect(untestedChecks({ checkRuns, required: REQUIRED })).toStrictEqual([E2E])
  })

  it("counts no commit as tested when the rules require no check", () => {
    expect(isTested({ checkRuns: passedAll, required: [] })).toBe(false)
  })
})

describe("testedReport", () => {
  it("names the checks a tested commit passed", () => {
    expect(testedReport({ checkRuns: passedAll, required: REQUIRED })).toBe(
      `The commit passed every check that main requires: ${REQUIRED.join(", ")}.`,
    )
  })

  it("names the required checks a commit has not passed", () => {
    expect(testedReport({ checkRuns: [], required: [VERIFY, E2E] })).toBe(
      `The commit has not passed ${VERIFY}, ${E2E}, which main requires.`,
    )
  })

  it("explains why no commit counts as tested without required checks", () => {
    expect(testedReport({ checkRuns: passedAll, required: [] })).toBe(
      "The rules of main require no status check, so no commit counts as tested.",
    )
  })
})

const REPOSITORY = "saasyland/saasyland.com"
const COMMIT = "0123456789abcdef0123456789abcdef01234567"
const RULES_PATH = `repos/${REPOSITORY}/rules/branches/${GITHUB_MAIN_BRANCH}`
const CHECK_RUNS_PATH = `repos/${REPOSITORY}/commits/${COMMIT}/check-runs?per_page=100`

const runWithCheckRuns = (checkRuns: readonly { conclusion: string | null; name: string }[]): string[][] => {
  const gh = createScriptedExecutable({
    answers: [
      { args: ["api", RULES_PATH], stdout: JSON.stringify(RULES) },
      { args: ["api", CHECK_RUNS_PATH], stdout: JSON.stringify({ check_runs: checkRuns, total_count: checkRuns.length }) },
    ],
    name: SYSTEM_EXECUTABLE.GH,
  })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)
  vi.stubEnv("GITHUB_REPOSITORY", REPOSITORY)
  withScriptArguments([COMMIT])
  outputCommitTested()

  return gh.calls()
}

describe("outputCommitTested", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("reads the rules of main and the commit's check runs through gh and outputs that the commit is tested", () => {
    const output = captureProgramOutput()

    expect(runWithCheckRuns(passedAll)).toStrictEqual([
      ["api", RULES_PATH],
      ["api", CHECK_RUNS_PATH],
    ])
    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: SYSTEM_EXECUTABLE.GH })
    expect(output.stderr()).toBe(`${testedReport({ checkRuns: passedAll, required: REQUIRED })}\n`)
    expect(output.stdout()).toBe("tested=true\n")
  })

  it("outputs that a commit missing a required check is not tested, and says which", () => {
    const output = captureProgramOutput()

    runWithCheckRuns(passedAll.filter(({ name }) => name !== E2E))

    expect(output.stderr()).toBe(`The commit has not passed ${E2E}, which main requires.\n`)
    expect(output.stdout()).toBe("tested=false\n")
  })

  it("refuses an argument that is not a full commit hash", () => {
    withScriptArguments(["main"])

    expect(() => {
      outputCommitTested()
    }).toThrow("Invalid string")
  })
})
