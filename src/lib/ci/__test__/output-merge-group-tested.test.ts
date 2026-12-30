import { describe, expect, it, vi } from "vite-plus/test"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Testing } from "~/src/modules/_core/types/testing"

import { BRANCH_RULES, PASSED_CHECK_RUNS, REQUIRED_CHECK } from "~/src/lib/ci/__test__/fixtures/commit-checks.fixture"
import { outputMergeGroupTested, pullRequestOf } from "~/src/lib/ci/output-merge-group-tested"
import { systemExecutable } from "~/src/lib/programs/executables"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const REPOSITORY = "saasyland/saasyland.com"
const BASE = "a".repeat(40)
const GROUP = "b".repeat(40)
const HEAD = "c".repeat(40)
const TREE = "d".repeat(40)
const OTHER_TREE = "e".repeat(40)
const PULL_REQUEST = "1014"
const BRANCH = `refs/heads/gh-readonly-queue/main/pr-${PULL_REQUEST}-${BASE}`

const REFERENCE_CALL = ["api", `repos/${REPOSITORY}/git/ref/pull/${PULL_REQUEST}/head`]
const GROUP_CALL = ["api", `repos/${REPOSITORY}/git/commits/${GROUP}`]
const HEAD_CALL = ["api", `repos/${REPOSITORY}/git/commits/${HEAD}`]
const COMPARE_CALL = ["api", `repos/${REPOSITORY}/compare/${BASE}...${HEAD}`, "--jq", ".behind_by"]
const RULES_CALL = ["api", `repos/${REPOSITORY}/rules/branches/${GITHUB.MAIN_BRANCH}`]
const CHECK_RUNS_CALL = ["api", `repos/${REPOSITORY}/commits/${HEAD}/check-runs?per_page=100`]

const answersOf = ({
  behindBy = 0,
  groupTree = TREE,
  uploadConclusion = GITHUB.CHECK.CONCLUSION.SUCCESS,
}: {
  readonly behindBy?: number
  readonly groupTree?: string
  readonly uploadConclusion?: string
}): Testing["scriptedAnswer"][] => [
  { args: REFERENCE_CALL, stdout: { object: { sha: HEAD } } },
  { args: GROUP_CALL, stdout: { parents: [{ sha: BASE }], tree: { sha: groupTree } } },
  { args: HEAD_CALL, stdout: { parents: [{ sha: BASE }], tree: { sha: TREE } } },
  { args: COMPARE_CALL, stdout: String(behindBy) },
  { args: RULES_CALL, stdout: BRANCH_RULES },
  {
    args: CHECK_RUNS_CALL,
    stdout: {
      check_runs: [
        ...PASSED_CHECK_RUNS.filter(({ name }) => name !== REQUIRED_CHECK.UPLOAD),
        { conclusion: uploadConclusion, name: REQUIRED_CHECK.UPLOAD },
      ],
    },
  },
]

const prepareGh = (answers: readonly Testing["scriptedAnswer"][]): Testing["scriptedExecutable"] => {
  const gh = createScriptedExecutable({ answers, name: PROGRAMS.SYSTEM.GH })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)
  vi.stubEnv("GITHUB_REPOSITORY", REPOSITORY)
  withScriptArguments([GROUP, BRANCH])

  return gh
}

const runWithAnswers = async (answers: readonly Testing["scriptedAnswer"][]): Promise<string[][]> => {
  const gh = prepareGh(answers)
  await outputMergeGroupTested()

  return gh.calls()
}

describe(pullRequestOf, () => {
  it("reads the pull request's number from the queue's branch", () => {
    expect(pullRequestOf(BRANCH)).toBe(PULL_REQUEST)
  })

  it.each(["refs/heads/main", `refs/heads/gh-readonly-queue/release/pr-1-${BASE}`, "refs/pull/1014/merge"])(
    "refuses %s, which is no branch of the queue of main",
    (branch) => {
      expect(() => pullRequestOf(branch)).toThrow("expected object")
    },
  )
})

describe(outputMergeGroupTested, () => {
  it("outputs that the group is tested when the pull request passed every required check on the same code", async () => {
    const output = captureProgramOutput()

    const calls = await runWithAnswers(answersOf({}))

    expect(new Set(calls)).toStrictEqual(new Set([REFERENCE_CALL, GROUP_CALL, HEAD_CALL, COMPARE_CALL, RULES_CALL, CHECK_RUNS_CALL]))
    expect(output.stdout()).toBe("tested=true\n")
    expect(output.stderr()).toContain(`The queue holds exactly the code of pull request #${PULL_REQUEST}, at ${HEAD}.\n`)
  })

  it.each([
    { queue: { behindBy: 1 }, reason: "main holds a commit that the pull request does not" },
    { queue: { groupTree: OTHER_TREE }, reason: "the group's files differ from the pull request's" },
  ])("outputs that the group is not tested when $reason, without reading the checks", async ({ queue }) => {
    const output = captureProgramOutput()

    const calls = await runWithAnswers(answersOf(queue))

    expect(calls).toHaveLength(4)
    expect(new Set(calls)).toStrictEqual(new Set([REFERENCE_CALL, GROUP_CALL, HEAD_CALL, COMPARE_CALL]))
    expect(output.stdout()).toBe("tested=false\n")
    expect(output.stderr()).toBe(`The queue changed the code that pull request #${PULL_REQUEST} tested, so every check runs again.\n`)
  })

  it("outputs that the group is not tested when the pull request skipped a required check, such as a fork's Worker upload", async () => {
    const output = captureProgramOutput()

    await runWithAnswers(answersOf({ uploadConclusion: GITHUB.CHECK.CONCLUSION.SKIPPED }))

    expect(output.stdout()).toBe("tested=false\n")
    expect(output.stderr()).toContain(`The commit has not passed ${REQUIRED_CHECK.UPLOAD}, which main requires.\n`)
  })

  it("fails without an output when GitHub does not answer, so the workflow runs every check", async () => {
    const output = captureProgramOutput()

    const gh = prepareGh([{ args: REFERENCE_CALL, status: 1 }])

    await expect(outputMergeGroupTested()).rejects.toThrow("gh api failed")
    expect(output.stdout()).toBe("")

    await vi.waitFor(() => {
      expect(new Set(gh.calls())).toStrictEqual(new Set([REFERENCE_CALL, GROUP_CALL]))
    })
  })
})
