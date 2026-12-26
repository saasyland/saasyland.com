import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"

import { BRANCH_RULES, PASSED_CHECK_RUNS, REQUIRED_CHECK, REQUIRED_CHECKS } from "~/src/lib/ci/__test__/fixtures/commit-checks.fixture"
import { testedReport } from "~/src/lib/ci/commit-checks"
import { outputCommitTested } from "~/src/lib/ci/output-commit-tested"
import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/lib/programs/executables"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const REPOSITORY = "saasyland/saasyland.com"
const COMMIT = "0123456789abcdef0123456789abcdef01234567"
const RULES_PATH = `repos/${REPOSITORY}/rules/branches/${GITHUB_MAIN_BRANCH}`
const CHECK_RUNS_PATH = `repos/${REPOSITORY}/commits/${COMMIT}/check-runs?per_page=100`

const runWithCheckRuns = async (checkRuns: readonly { conclusion: string | null; name: string }[]): Promise<string[][]> => {
  const gh = createScriptedExecutable({
    answers: [
      { args: ["api", RULES_PATH], stdout: JSON.stringify(BRANCH_RULES) },
      { args: ["api", CHECK_RUNS_PATH], stdout: JSON.stringify({ check_runs: checkRuns, total_count: checkRuns.length }) },
    ],
    name: SYSTEM_EXECUTABLE.GH,
  })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)
  vi.stubEnv("GITHUB_REPOSITORY", REPOSITORY)
  withScriptArguments([COMMIT])
  await outputCommitTested()

  return gh.calls()
}

describe("outputCommitTested", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("reads the rules of main and the commit's check runs through gh and outputs that the commit is tested", async () => {
    const output = captureProgramOutput()

    const calls = await runWithCheckRuns(PASSED_CHECK_RUNS)

    expect(new Set(calls)).toStrictEqual(
      new Set([
        ["api", RULES_PATH],
        ["api", CHECK_RUNS_PATH],
      ]),
    )
    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: SYSTEM_EXECUTABLE.GH })
    expect(output.stderr()).toBe(`${testedReport({ checkRuns: PASSED_CHECK_RUNS, required: REQUIRED_CHECKS })}\n`)
    expect(output.stdout()).toBe("tested=true\n")
  })

  it("outputs that a commit missing a required check is not tested, and says which", async () => {
    const output = captureProgramOutput()

    await runWithCheckRuns(PASSED_CHECK_RUNS.filter(({ name }) => name !== REQUIRED_CHECK.E2E))

    expect(output.stderr()).toBe(`The commit has not passed ${REQUIRED_CHECK.E2E}, which main requires.\n`)
    expect(output.stdout()).toBe("tested=false\n")
  })

  it("refuses an argument that is not a full commit hash", async () => {
    withScriptArguments(["main"])

    await expect(outputCommitTested()).rejects.toThrow("Invalid string")
  })
})
