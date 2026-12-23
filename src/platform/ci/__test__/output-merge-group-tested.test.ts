import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { BRANCH_RULES, PASSED_CHECK_RUNS, REQUIRED_CHECK } from "~/src/platform/__test__/fixtures/commit-checks.fixture"
import { outputMergeGroupTested, pullRequestOf } from "~/src/platform/ci/output-merge-group-tested"
import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { captureProgramOutput, withScriptArguments } from "~/src/platform/testing/lib/program-output"
import { type ScriptedAnswer, createScriptedExecutable } from "~/src/platform/testing/lib/scripted-executable"

import { GITHUB_CHECK_CONCLUSION, GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"

vi.mock(import("~/src/platform/executables"), async (importOriginal) => {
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
const RULES_CALL = ["api", `repos/${REPOSITORY}/rules/branches/${GITHUB_MAIN_BRANCH}`]
const CHECK_RUNS_CALL = ["api", `repos/${REPOSITORY}/commits/${HEAD}/check-runs?per_page=100`]

interface Queue {
  readonly behindBy?: number
  readonly groupTree?: string
  readonly uploadConclusion?: string
}

const answersOf = ({ behindBy = 0, groupTree = TREE, uploadConclusion = GITHUB_CHECK_CONCLUSION.SUCCESS }: Queue): ScriptedAnswer[] => [
  { args: REFERENCE_CALL, stdout: JSON.stringify({ object: { sha: HEAD } }) },
  { args: GROUP_CALL, stdout: JSON.stringify({ parents: [{ sha: BASE }], tree: { sha: groupTree } }) },
  { args: HEAD_CALL, stdout: JSON.stringify({ parents: [{ sha: BASE }], tree: { sha: TREE } }) },
  { args: COMPARE_CALL, stdout: String(behindBy) },
  { args: RULES_CALL, stdout: JSON.stringify(BRANCH_RULES) },
  {
    args: CHECK_RUNS_CALL,
    stdout: JSON.stringify({
      check_runs: [
        ...PASSED_CHECK_RUNS.filter(({ name }) => name !== REQUIRED_CHECK.UPLOAD),
        { conclusion: uploadConclusion, name: REQUIRED_CHECK.UPLOAD },
      ],
    }),
  },
]

const runWithAnswers = async (answers: readonly ScriptedAnswer[]): Promise<string[][]> => {
  const gh = createScriptedExecutable({ answers, name: SYSTEM_EXECUTABLE.GH })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)
  vi.stubEnv("GITHUB_REPOSITORY", REPOSITORY)
  withScriptArguments([GROUP, BRANCH])
  await outputMergeGroupTested()

  return gh.calls()
}

describe("pullRequestOf", () => {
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

describe("outputMergeGroupTested", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("outputs that the group is tested when the pull request passed every required check on the same code", async () => {
    const output = captureProgramOutput()

    await expect(runWithAnswers(answersOf({}))).resolves.toStrictEqual([
      REFERENCE_CALL,
      GROUP_CALL,
      HEAD_CALL,
      COMPARE_CALL,
      RULES_CALL,
      CHECK_RUNS_CALL,
    ])
    expect(output.stdout()).toBe("tested=true\n")
    expect(output.stderr()).toContain(`The queue holds exactly the code of pull request #${PULL_REQUEST}, at ${HEAD}.\n`)
  })

  it.each([
    { queue: { behindBy: 1 }, reason: "main holds a commit that the pull request does not" },
    { queue: { groupTree: OTHER_TREE }, reason: "the group's files differ from the pull request's" },
  ])("outputs that the group is not tested when $reason, without reading the checks", async ({ queue }) => {
    const output = captureProgramOutput()

    await expect(runWithAnswers(answersOf(queue))).resolves.toStrictEqual([REFERENCE_CALL, GROUP_CALL, HEAD_CALL, COMPARE_CALL])
    expect(output.stdout()).toBe("tested=false\n")
    expect(output.stderr()).toBe(`The queue changed the code that pull request #${PULL_REQUEST} tested, so every check runs again.\n`)
  })

  it("outputs that the group is not tested when the pull request skipped a required check, such as a fork's Worker upload", async () => {
    const output = captureProgramOutput()

    await runWithAnswers(answersOf({ uploadConclusion: GITHUB_CHECK_CONCLUSION.SKIPPED }))

    expect(output.stdout()).toBe("tested=false\n")
    expect(output.stderr()).toContain(`The commit has not passed ${REQUIRED_CHECK.UPLOAD}, which main requires.\n`)
  })

  it("fails without an output when GitHub does not answer, so the workflow runs every check", async () => {
    const output = captureProgramOutput()

    await expect(runWithAnswers([])).rejects.toThrow("gh api failed")
    expect(output.stdout()).toBe("")
  })
})
