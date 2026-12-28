import { writeFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Ci } from "~/src/modules/_core/types/ci"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"
import type { Programs } from "~/src/modules/_core/types/programs"

import { changedSkills, findUpdates, issueBody, readUpdates, reportUpdates, syncIssue, writeUpdates } from "~/src/lib/ci/report-updates"
import { runCommand, systemExecutable } from "~/src/lib/programs/executables"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { present } from "~/src/lib/testing/lib/present"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"

import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    runCommand: vi.fn<typeof actual.runCommand>(actual.runCommand),
    systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable),
  }
})

const RESEND_SOURCE = "resend/resend-skills"
const RESEND = "resend"
const GONE = "gone"
const KEPT = "kept"
const ISSUE_NUMBER = 42

const skill = (locked: Pick<Dependencies["lockedSkill"], "commit" | "computedHash">): Dependencies["lockedSkill"] => ({
  ...locked,
  skillPath: "skills/resend/SKILL.md",
  source: RESEND_SOURCE,
})

const RANGE: Dependencies["outdatedDependency"] = { latest: "6.40.0", name: RESEND, package: RESEND, spec: "^6.39.0", version: "6.39.0" }
const PINNED: Dependencies["outdatedDependency"] = {
  latest: "1.7.30",
  name: "better-auth",
  package: "better-auth",
  spec: "1.7.27",
  version: "1.7.27",
}
const SKILL_CHANGE = { from: "063246e", name: RESEND, source: RESEND_SOURCE, to: "abcdef1" }
const CHECKOUT = "actions/checkout"
const ACTION_CHANGE = { from: "v7.0.0", name: CHECKOUT, to: "v7.0.1" }
const NOTHING: Ci["updates"] = { actions: [], packages: [], skills: [] }
const EVERYTHING_BUT_PINS: Ci["updates"] = { actions: [ACTION_CHANGE], packages: [RANGE], skills: [SKILL_CHANGE] }
const EVERYTHING: Ci["updates"] = { actions: [ACTION_CHANGE], packages: [RANGE, PINNED], skills: [SKILL_CHANGE] }

describe(changedSkills, () => {
  it("names each skill whose files changed upstream, with the commits it moves between", () => {
    const before = {
      [GONE]: skill({ commit: "1111111", computedHash: "g1" }),
      [KEPT]: skill({ commit: "2222222", computedHash: "k1" }),
      [RESEND]: skill({ commit: "063246e39987", computedHash: "r1" }),
    }
    const after = {
      [KEPT]: skill({ commit: "3333333", computedHash: "k1" }),
      [RESEND]: skill({ commit: "abcdef1234567", computedHash: "r2" }),
    }

    expect(changedSkills({ after, before })).toStrictEqual([SKILL_CHANGE])
  })

  it("marks a commit the lock does not record as unknown", () => {
    expect(
      changedSkills({ after: { [RESEND]: skill({ computedHash: "r2" }) }, before: { [RESEND]: skill({ computedHash: "r1" }) } }),
    ).toStrictEqual([{ from: "unknown", name: RESEND, source: RESEND_SOURCE, to: "unknown" }])
  })
})

describe(issueBody, () => {
  it("tells how to update and lists the packages, marking the pins, the skills and the GitHub Actions", () => {
    const body = issueBody(EVERYTHING)

    expect(body).toContain(`Run \`${DEPENDENCIES.UPDATES.COMMAND}\``)
    expect(body).toContain(`| \`${RESEND}\` | 6.39.0 | 6.40.0 | \`${DEPENDENCIES.UPDATES.COMMAND}\` |`)
    expect(body).toContain("| `better-auth` | 1.7.27 | 1.7.30 | by hand: pinned |")
    expect(body).toContain(`| \`${RESEND}\` | \`${RESEND_SOURCE}\` | 063246e | abcdef1 |`)
    expect(body).toContain(`| \`${CHECKOUT}\` | v7.0.0 | v7.0.1 |`)
    expect(body.endsWith("|\n")).toBe(true)
  })

  it("leaves out a section that has nothing to list", () => {
    expect(issueBody({ actions: [], packages: [RANGE], skills: [] })).not.toContain("## Agent skills")
    expect(issueBody({ actions: [], packages: [], skills: [SKILL_CHANGE] })).not.toContain("## Packages")
    expect(issueBody({ actions: [], packages: [RANGE], skills: [] })).not.toContain("## GitHub Actions")
  })
})

const fakeGh = ({
  open,
  status = PROGRAMS.EXIT_CODE.SUCCESS,
}: {
  readonly open: readonly { number: number; title: string }[]
  readonly status?: number
}) => {
  const gh = vi.fn<Ci["gh"]>(([, command]) => ({ status, stdout: command === "list" ? JSON.stringify(open) : "" }))

  return gh
}

const OPEN = [
  { number: 7, title: "Something else" },
  { number: ISSUE_NUMBER, title: DEPENDENCIES.UPDATES.ISSUE_TITLE },
]

describe(syncIssue, () => {
  it("opens the issue when there are updates and none is open", () => {
    const gh = fakeGh({ open: [] })

    expect(syncIssue({ gh, updates: EVERYTHING })).toBe(DEPENDENCIES.UPDATES.ISSUE_ACTION.CREATED)
    expect(gh).toHaveBeenLastCalledWith(["issue", "create", "--title", DEPENDENCIES.UPDATES.ISSUE_TITLE, "--body", issueBody(EVERYTHING)])
  })

  it("opens the issue when only a GitHub Action has a newer release", () => {
    const gh = fakeGh({ open: [] })
    const actionsOnly: Ci["updates"] = { ...NOTHING, actions: [ACTION_CHANGE] }

    expect(syncIssue({ gh, updates: actionsOnly })).toBe(DEPENDENCIES.UPDATES.ISSUE_ACTION.CREATED)
  })

  it("rewrites the open issue with the current updates", () => {
    const gh = fakeGh({ open: OPEN })

    expect(syncIssue({ gh, updates: EVERYTHING })).toBe(DEPENDENCIES.UPDATES.ISSUE_ACTION.UPDATED)
    expect(gh).toHaveBeenLastCalledWith(["issue", "edit", String(ISSUE_NUMBER), "--body", issueBody(EVERYTHING)])
  })

  it("closes the open issue once everything is up to date", () => {
    const gh = fakeGh({ open: OPEN })

    expect(syncIssue({ gh, updates: NOTHING })).toBe(DEPENDENCIES.UPDATES.ISSUE_ACTION.CLOSED)
    expect(gh).toHaveBeenLastCalledWith(["issue", "close", String(ISSUE_NUMBER), "--comment", DEPENDENCIES.UPDATES.UP_TO_DATE_COMMENT])
  })

  it("does nothing when everything is up to date and no issue is open", () => {
    const gh = fakeGh({ open: [] })

    expect(syncIssue({ gh, updates: NOTHING })).toBe(DEPENDENCIES.UPDATES.ISSUE_ACTION.NONE)
    expect(gh).toHaveBeenCalledOnce()
  })

  it("fails when gh fails", () => {
    expect(() => syncIssue({ gh: fakeGh({ open: [], status: PROGRAMS.EXIT_CODE.FAILURE }), updates: NOTHING })).toThrow("gh issue list")
  })
})

const repository = (): string =>
  createSkillsRepository({
    dependencies: { [RESEND]: "^6.39.0" },
    files: { ".github/workflows/ci.yml": `steps:\n  - uses: ${CHECKOUT}@${"a".repeat(40)} # v7.0.0\n` },
    resolved: { [RESEND]: `${RESEND}@6.39.0` },
    skills: { [RESEND]: skill({ commit: "063246e", computedHash: "r1" }) },
  })

const latestOf = (): Promise<string> => Promise.resolve("6.40.0")

const releaseOf: Dependencies["latestRelease"] = () => ({ commit: "b".repeat(40), version: "v7.0.1" })

describe(findUpdates, () => {
  it("lists the outdated packages, the skills the update changed and the GitHub Actions with a newer release", async () => {
    const root = repository()
    const updateSkills = (): number => {
      writeFileSync(
        join(root, SKILLS.LOCK_FILE),
        JSON.stringify({ skills: { [RESEND]: skill({ commit: "abcdef1", computedHash: "r2" }) }, version: 2 }),
      )

      return PROGRAMS.EXIT_CODE.SUCCESS
    }

    await expect(findUpdates({ latestOf, releaseOf, root, updateSkills })).resolves.toStrictEqual({
      actions: [ACTION_CHANGE],
      packages: [RANGE],
      skills: [SKILL_CHANGE],
    })
  })

  it("fails when the skills update fails", async () => {
    await expect(findUpdates({ latestOf, releaseOf, root: repository(), updateSkills: () => PROGRAMS.EXIT_CODE.FAILURE })).rejects.toThrow(
      `bun ${SKILLS.UPDATE_SCRIPT.join(" ")} failed`,
    )
  })
})

describe("writeUpdates and readUpdates", () => {
  it("hand the updates from the step that finds them to the step that writes the issue", () => {
    const path = join(createContentDirectory({}), "updates.json")
    writeUpdates({ path, updates: EVERYTHING })

    expect(readUpdates(path)).toStrictEqual(EVERYTHING)
  })
})

const SYSTEM_BIN = "/usr/bin"
const UPDATES_FILE = "updates.json"
const NEW_COMMIT = "b".repeat(40)
const SETTLED = "2020-01-01T00:00:00.000Z"

const useCommands = (answer: (call: { readonly args: readonly string[]; readonly command: string }) => Programs["commandResult"]): void => {
  vi.mocked(systemExecutable).mockImplementation(({ name }) => `${SYSTEM_BIN}/${name}`)
  vi.mocked(runCommand).mockImplementation(({ args, command }) => answer({ args, command }))
}

describe(reportUpdates, () => {
  afterEach(() => {
    vi.mocked(runCommand).mockClear()
  })

  it("finds the package, skill and GitHub Action updates of the repository and writes them for the issue step", async () => {
    const output = captureProgramOutput()
    const root = repository()
    const packument = vi.fn<() => Promise<Response>>(() =>
      Promise.resolve(Response.json({ "dist-tags": { latest: "6.40.0" }, time: { "6.39.0": SETTLED, "6.40.0": SETTLED } })),
    )

    writeFileSync(join(root, DEPENDENCIES.FILE.BUNFIG), "[install]\nminimumReleaseAge = 259200\n")
    vi.stubGlobal("fetch", packument)
    const answers = new Map([
      [
        process.execPath,
        () => {
          writeFileSync(
            join(root, SKILLS.LOCK_FILE),
            JSON.stringify({ skills: { [RESEND]: skill({ commit: "abcdef1", computedHash: "r2" }) }, version: 2 }),
          )

          return { status: PROGRAMS.EXIT_CODE.SUCCESS, stdout: "" }
        },
      ],
      [`${SYSTEM_BIN}/${PROGRAMS.SYSTEM.GIT}`, () => ({ status: PROGRAMS.EXIT_CODE.SUCCESS, stdout: `${NEW_COMMIT}\trefs/tags/v7.0.1\n` })],
    ])
    useCommands(({ command }) => present(answers.get(command))())
    withScriptArguments([DEPENDENCIES.UPDATES.REPORT_MODE.FIND, UPDATES_FILE])

    await reportUpdates(root)

    expect(packument).toHaveBeenCalledWith(`${DEPENDENCIES.NPM_REGISTRY}/${RESEND}`)
    expect(vi.mocked(runCommand).mock.calls).toStrictEqual([
      [
        {
          args: ["ls-remote", "--tags", `https://github.com/${CHECKOUT}.git`],
          capture: true,
          command: `${SYSTEM_BIN}/${PROGRAMS.SYSTEM.GIT}`,
        },
      ],
      [{ args: SKILLS.UPDATE_SCRIPT, command: process.execPath, cwd: root }],
    ])
    expect(readUpdates(join(root, UPDATES_FILE))).toStrictEqual(EVERYTHING_BUT_PINS)
    expect(output.stdout()).toBe("1 packages, 1 skills and 1 GitHub Actions have updates.\n")
  })

  it("writes the issue from the updates the find step wrote, through gh", async () => {
    const output = captureProgramOutput()
    const root = createContentDirectory({})

    writeUpdates({ path: join(root, UPDATES_FILE), updates: EVERYTHING })
    const answers = new Map([
      ["create", ""],
      ["list", "[]"],
    ])
    useCommands(({ args: [, command] }) => ({ status: PROGRAMS.EXIT_CODE.SUCCESS, stdout: present(answers.get(present(command))) }))
    withScriptArguments([DEPENDENCIES.UPDATES.REPORT_MODE.ISSUE, UPDATES_FILE])

    await reportUpdates(root)

    expect(vi.mocked(runCommand)).toHaveBeenLastCalledWith({
      args: ["issue", "create", "--title", DEPENDENCIES.UPDATES.ISSUE_TITLE, "--body", issueBody(EVERYTHING)],
      capture: true,
      command: `${SYSTEM_BIN}/${PROGRAMS.SYSTEM.GH}`,
    })
    expect(output.stdout()).toBe(`Issue "${DEPENDENCIES.UPDATES.ISSUE_TITLE}": ${DEPENDENCIES.UPDATES.ISSUE_ACTION.CREATED}.\n`)
  })

  it("refuses a mode it does not know", async () => {
    withScriptArguments(["publish", UPDATES_FILE])

    await expect(reportUpdates(createContentDirectory({}))).rejects.toThrow("Invalid option")
  })
})
