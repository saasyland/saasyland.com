import { readFileSync } from "node:fs"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"
import { parse } from "yaml"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { CI } from "~/src/modules/_core/constants/ci"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Testing } from "~/src/modules/_core/types/testing"
import { repositoryZodSchemas } from "~/src/modules/_core/zod/repository"

import { systemExecutable } from "~/src/lib/programs/executables"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

import { enqueuePr, squashTitle } from "~/scripts/enqueue-pr"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const PULL_REQUEST = "280"
const BRANCH = "ci/1107-repair"
const HEAD = "9baec6b7664e0022f5d2b11c26051de141588bca"
const TITLE = "ci: test pull requests together in the merge queue"
const SUBJECT = `⚙️ ${TITLE}`
const CORE_JOURNEY = "Journey (core)"
const MONDAY = "2026-12-21T12:00:00Z"
const TUESDAY = "2026-12-22T12:00:00Z"
const WEDNESDAY = "2026-12-23T12:00:00Z"

const journeyRuns = (filter: string): string[] => [
  "api",
  `repos/{owner}/{repo}/actions/workflows/journey.yml/runs?${filter}&status=completed&per_page=100`,
]

const VIEW = ["pr", "view", PULL_REQUEST, "--json", "headRefName,headRefOid,title"]
const RUNS_ON_MAIN = journeyRuns("branch=main")
const RUNS_ON_HEAD = journeyRuns(`head_sha=${HEAD}`)
const EDIT = ["pr", "edit", PULL_REQUEST, "--title", SUBJECT]
const MERGE = ["pr", "merge", PULL_REQUEST, "--auto", "--squash"]

interface Run {
  readonly conclusion: string
  readonly day: string
  readonly name?: string
}

const runUrl = (day: string): string => `https://github.com/saasyland/saasyland.com/actions/runs/${Date.parse(day)}`

const runsAnswer = (runs: readonly Run[]): string =>
  JSON.stringify({
    workflow_runs: runs.map(({ conclusion, day, name = CI.JOURNEY.ALL_CHECKS }) => ({
      conclusion,
      display_title: name,
      html_url: runUrl(day),
      run_started_at: day,
    })),
  })

const useGh = ({
  onHead = { args: RUNS_ON_HEAD, stdout: runsAnswer([]) },
  onMain,
  title = TITLE,
}: {
  readonly onHead?: Testing["scriptedAnswer"]
  readonly onMain: Testing["scriptedAnswer"]
  readonly title?: string
}): Testing["scriptedExecutable"] => {
  const gh = createScriptedExecutable({
    answers: [
      { args: VIEW, stdout: JSON.stringify({ headRefName: BRANCH, headRefOid: HEAD, title }) },
      onMain,
      onHead,
      { args: ["pr", "edit"] },
      { args: ["pr", "merge"] },
    ],
    name: PROGRAMS.SYSTEM.GH,
  })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)

  return gh
}

const onMain = (runs: readonly Run[]): Testing["scriptedAnswer"] => ({ args: RUNS_ON_MAIN, stdout: runsAnswer(runs) })
const onHead = (runs: readonly Run[]): Testing["scriptedAnswer"] => ({ args: RUNS_ON_HEAD, stdout: runsAnswer(runs) })

const PASSED = { conclusion: GITHUB.CHECK.CONCLUSION.SUCCESS }
const FAILED = { conclusion: GITHUB.CHECK.CONCLUSION.FAILURE }
const STOPPED = { conclusion: GITHUB.CHECK.CONCLUSION.CANCELLED }

describe(squashTitle, () => {
  it("gives a pull request title the emoji the commit hook would, which the merge queue's squash commit then carries", () => {
    expect(squashTitle(`${TITLE} `)).toBe(SUBJECT)
  })

  it("keeps a title that already has its emoji", () => {
    expect(squashTitle(SUBJECT)).toBe(SUBJECT)
  })
})

describe("the name of a whole journey", () => {
  it("is the one journey.yml gives a scheduled run and a run of all journeys", () => {
    const workflow = repositoryZodSchemas.namedRun.parse(parse(readFileSync(".github/workflows/journey.yml", "utf8")))

    expect(workflow["run-name"].replace(`\${{ inputs.journey || 'all' }}`, "all")).toBe(CI.JOURNEY.ALL_CHECKS)
  })
})

describe(enqueuePr, () => {
  beforeEach(() => {
    withScriptArguments([PULL_REQUEST])
  })

  it("gives the title its emoji and queues the pull request while the newest whole journey on main passes", async () => {
    const output = captureProgramOutput()
    const gh = useGh({ onMain: onMain([{ ...PASSED, day: TUESDAY }]) })

    await enqueuePr()

    expect(gh.calls()).toStrictEqual([VIEW, RUNS_ON_MAIN, EDIT, MERGE])
    expect(output.stdout()).toBe(`#280 lands on main as "${SUBJECT} (#280)" once the merge queue's checks pass.\n`)
    expect(output.exitCode()).not.toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("leaves a title that already has its emoji", async () => {
    captureProgramOutput()
    const gh = useGh({ onMain: onMain([{ ...PASSED, day: TUESDAY }]), title: SUBJECT })

    await enqueuePr()

    expect(gh.calls()).toStrictEqual([VIEW, RUNS_ON_MAIN, MERGE])
  })

  it("refuses a title outside the commit format before it asks about the journey", async () => {
    const output = captureProgramOutput()
    const gh = useGh({ onMain: onMain([]), title: "Queue every pull request" })

    await enqueuePr()

    expect(gh.calls()).toStrictEqual([VIEW])
    expect(output.stderr()).toContain("Pull request #280 needs a conventional title:\n")
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })
})

describe("the hold on the merge queue", () => {
  beforeEach(() => {
    withScriptArguments([PULL_REQUEST])
  })

  it("changes and queues nothing while the newest whole journey on main has failed, and shows the run and how to continue", async () => {
    const output = captureProgramOutput()
    const gh = useGh({ onMain: onMain([{ ...FAILED, day: TUESDAY }]) })

    await enqueuePr()

    expect(gh.calls()).toStrictEqual([VIEW, RUNS_ON_MAIN, RUNS_ON_HEAD])
    expect(output.stdout()).toBe("")
    expect(output.stderr().split("\n")).toStrictEqual([
      "#280 was not queued: the newest whole journey on main did not pass.",
      runUrl(TUESDAY),
      "If the cause is gone, run the journey on main again: gh workflow run journey.yml --ref main -f journey=all",
      `If #280 repairs the journey, run it on that branch: gh workflow run journey.yml --ref ${BRANCH} -f journey=all`,
      "Run this command again once the journey has passed. See content/docs/testing/journey-suite.en-US.mdx#when-the-journey-fails",
      "",
    ])
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it.each([
    {
      name: "failed after one that passed",
      runs: [
        { ...PASSED, day: MONDAY },
        { ...FAILED, day: TUESDAY },
      ],
    },
    {
      name: "was cancelled or reached its time limit",
      runs: [
        { ...STOPPED, day: TUESDAY },
        { ...PASSED, day: MONDAY },
      ],
    },
    {
      name: "failed, although a single journey passed since",
      runs: [
        { ...PASSED, day: WEDNESDAY, name: CORE_JOURNEY },
        { ...FAILED, day: TUESDAY },
      ],
    },
  ])("holds the queue when the newest whole journey on main $name", async ({ runs }) => {
    const output = captureProgramOutput()
    const gh = useGh({ onMain: onMain(runs) })

    await enqueuePr()

    expect(gh.calls()).toStrictEqual([VIEW, RUNS_ON_MAIN, RUNS_ON_HEAD])
    expect(output.stderr()).toContain(`\n${runUrl(TUESDAY)}\n`)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it.each([
    {
      name: "the whole journey passed since, on schedule or by hand",
      runs: [
        { ...PASSED, day: WEDNESDAY },
        { ...FAILED, day: TUESDAY },
      ],
    },
    {
      name: "an older run was repeated and passed, which GitHub lists below the newer run that failed",
      runs: [
        { ...FAILED, day: TUESDAY },
        { ...PASSED, day: WEDNESDAY },
      ],
    },
    {
      name: "only a single journey failed since the whole journey passed",
      runs: [
        { ...FAILED, day: WEDNESDAY, name: CORE_JOURNEY },
        { ...PASSED, day: TUESDAY },
      ],
    },
    { name: "the whole journey has never run", runs: [] },
  ])("queues when $name", async ({ runs }) => {
    captureProgramOutput()
    const gh = useGh({ onMain: onMain(runs) })

    await enqueuePr()

    expect(gh.calls()).toStrictEqual([VIEW, RUNS_ON_MAIN, EDIT, MERGE])
  })

  it("queues the pull request that repairs the journey once the whole journey has passed on its head commit", async () => {
    captureProgramOutput()
    const gh = useGh({
      onHead: onHead([
        { ...PASSED, day: WEDNESDAY },
        { ...FAILED, day: TUESDAY },
      ]),
      onMain: onMain([{ ...FAILED, day: TUESDAY }]),
    })

    await enqueuePr()

    expect(gh.calls()).toStrictEqual([VIEW, RUNS_ON_MAIN, RUNS_ON_HEAD, EDIT, MERGE])
  })

  it.each([
    { name: "only a single journey passed", runs: [{ ...PASSED, day: WEDNESDAY, name: CORE_JOURNEY }] },
    {
      name: "the whole journey failed last",
      runs: [
        { ...FAILED, day: WEDNESDAY },
        { ...PASSED, day: TUESDAY },
      ],
    },
  ])("holds a pull request on whose head commit $name", async ({ runs }) => {
    const output = captureProgramOutput()
    const gh = useGh({ onHead: onHead(runs), onMain: onMain([{ ...FAILED, day: TUESDAY }]) })

    await enqueuePr()

    expect(gh.calls()).toStrictEqual([VIEW, RUNS_ON_MAIN, RUNS_ON_HEAD])
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it.each([
    { asked: [VIEW, RUNS_ON_MAIN], gh: { onMain: { args: RUNS_ON_MAIN, status: 1 } }, name: "does not answer about main" },
    {
      asked: [VIEW, RUNS_ON_MAIN],
      gh: { onMain: { args: RUNS_ON_MAIN, stdout: '{"message":"Server Error"}' } },
      name: "answers about main without any runs in it",
    },
    {
      asked: [VIEW, RUNS_ON_MAIN, RUNS_ON_HEAD],
      gh: { onHead: { args: RUNS_ON_HEAD, status: 1 }, onMain: onMain([{ ...FAILED, day: TUESDAY }]) },
      name: "does not answer about the head commit",
    },
  ])("queues nothing and says why when GitHub $name", async ({ asked, gh: answers }) => {
    captureProgramOutput()
    const gh = useGh(answers)

    await expect(enqueuePr()).rejects.toThrow("Nothing was queued: GitHub did not say whether the journey passed.")
    expect(gh.calls()).toStrictEqual(asked)
  })
})
