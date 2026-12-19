import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { SYSTEM_EXECUTABLE, runCommand, runProgram, scriptArguments, systemExecutable } from "~/src/platform/executables"
import {
  type LatestVersion,
  type OutdatedDependency,
  UPDATES_ISSUE_TITLE,
  UPDATES_REPORT_MODE,
  isUpdatedByCommand,
  latestVersion,
  outdatedDependencies,
  readDependencies,
  readMinimumReleaseAge,
} from "~/src/platform/toolchain/dependencies"
import { type ActionChange, type LatestRelease, latestRelease, outdatedActions } from "~/src/platform/toolchain/github-actions"
import { SKILLS_UPDATE_SCRIPT } from "~/src/platform/toolchain/skills"
import { type SkillsLock, readSkillsLock } from "~/src/platform/toolchain/skills-lock"

export const UPDATE_COMMAND = "bun run deps:update"
export const UP_TO_DATE_COMMENT = "Every dependency, agent skill and GitHub Action is on its latest version."

const SUCCESS_EXIT_CODE = 0
const SHORT_COMMIT_LENGTH = 7
const UNKNOWN_COMMIT = "unknown"

const issuesSchema = zod.array(zod.object({ number: zod.int(), title: zod.string() }))
const argumentsSchema = zod.tuple([zod.enum(UPDATES_REPORT_MODE), zod.string().min(1)])
const outdatedSchema = zod.object({
  latest: zod.string(),
  name: zod.string(),
  package: zod.string(),
  spec: zod.string(),
  version: zod.string(),
})
const skillChangeSchema = zod.object({ from: zod.string(), name: zod.string(), source: zod.string(), to: zod.string() })
const actionChangeSchema = zod.object({ from: zod.string(), name: zod.string(), to: zod.string() })
const updatesSchema = zod.object({
  actions: zod.array(actionChangeSchema),
  packages: zod.array(outdatedSchema),
  skills: zod.array(skillChangeSchema),
})

export interface SkillChange {
  readonly from: string
  readonly name: string
  readonly source: string
  readonly to: string
}

export interface Updates {
  readonly actions: readonly ActionChange[]
  readonly packages: readonly OutdatedDependency[]
  readonly skills: readonly SkillChange[]
}

export interface GhResult {
  readonly status: number
  readonly stdout: string
}

export type Gh = (args: readonly string[]) => GhResult

export const ISSUE_ACTION = { CLOSED: "closed", CREATED: "created", NONE: "none", UPDATED: "updated" } as const

type IssueAction = (typeof ISSUE_ACTION)[keyof typeof ISSUE_ACTION]

const shortCommit = (commit: string | undefined): string => (commit ?? UNKNOWN_COMMIT).slice(0, SHORT_COMMIT_LENGTH)

export const changedSkills = ({ after, before }: { readonly after: SkillsLock; readonly before: SkillsLock }): SkillChange[] =>
  Object.entries(before).flatMap(([name, entry]) => {
    const updated = after[name]

    if (updated === undefined || updated.computedHash === entry.computedHash) {
      return []
    }

    return [{ from: shortCommit(entry.commit), name, source: entry.source, to: shortCommit(updated.commit) }]
  })

const packageRow = (dependency: OutdatedDependency): string => {
  const how = isUpdatedByCommand(dependency) ? `\`${UPDATE_COMMAND}\`` : "by hand: pinned"

  return `| \`${dependency.name}\` | ${dependency.version} | ${dependency.latest} | ${how} |`
}

export const issueBody = ({ actions, packages, skills }: Updates): string => {
  const sections = [
    `Run \`${UPDATE_COMMAND}\` on a branch, then \`bun run check\`, \`bun run test:coverage\` and \`bun run build:test\`. It updates the dependencies, the agent skills and the GitHub Actions together. A pinned package moves by hand: read why it is pinned in the Dependencies docs first.`,
  ]

  if (packages.length > 0) {
    sections.push(
      [
        "## Packages",
        "",
        "| Package | Installed | Latest | Update |",
        "| --- | --- | --- | --- |",
        ...packages.map((dependency) => packageRow(dependency)),
      ].join("\n"),
    )
  }

  if (skills.length > 0) {
    sections.push(
      [
        "## Agent skills",
        "",
        "| Skill | Source | Locked | Latest |",
        "| --- | --- | --- | --- |",
        ...skills.map(({ from, name, source, to }) => `| \`${name}\` | \`${source}\` | ${from} | ${to} |`),
      ].join("\n"),
    )
  }

  if (actions.length > 0) {
    sections.push(
      [
        "## GitHub Actions",
        "",
        "| Action | Pinned | Latest |",
        "| --- | --- | --- |",
        ...actions.map(({ from, name, to }) => `| \`${name}\` | ${from} | ${to} |`),
      ].join("\n"),
    )
  }

  return `${sections.join("\n\n")}\n`
}

const ghOutput = ({ args, gh }: { readonly args: readonly string[]; readonly gh: Gh }): string => {
  const { status, stdout } = gh(args)

  if (status !== SUCCESS_EXIT_CODE) {
    throw new Error(`gh ${args.join(" ")} failed`)
  }

  return stdout
}

export const syncIssue = ({ gh, updates }: { readonly gh: Gh; readonly updates: Updates }): IssueAction => {
  const open = issuesSchema
    .parse(
      JSON.parse(
        ghOutput({
          args: ["issue", "list", "--state", "open", "--search", `${UPDATES_ISSUE_TITLE} in:title`, "--json", "number,title"],
          gh,
        }),
      ),
    )
    .find(({ title }) => title === UPDATES_ISSUE_TITLE)
  const pending = updates.actions.length > 0 || updates.packages.length > 0 || updates.skills.length > 0

  if (!pending) {
    if (open === undefined) {
      return ISSUE_ACTION.NONE
    }

    ghOutput({ args: ["issue", "close", String(open.number), "--comment", UP_TO_DATE_COMMENT], gh })

    return ISSUE_ACTION.CLOSED
  }

  const body = issueBody(updates)

  if (open === undefined) {
    ghOutput({ args: ["issue", "create", "--title", UPDATES_ISSUE_TITLE, "--body", body], gh })

    return ISSUE_ACTION.CREATED
  }

  ghOutput({ args: ["issue", "edit", String(open.number), "--body", body], gh })

  return ISSUE_ACTION.UPDATED
}

export const findUpdates = async ({
  latestOf,
  releaseOf,
  root,
  updateSkills,
}: {
  readonly latestOf: LatestVersion
  readonly releaseOf: LatestRelease
  readonly root: string
  readonly updateSkills: () => number
}): Promise<Updates> => {
  const packages = await outdatedDependencies({ dependencies: readDependencies(root), latestOf })
  const actions = outdatedActions({ latestOf: releaseOf, root })
  const before = readSkillsLock(root)

  if (updateSkills() !== SUCCESS_EXIT_CODE) {
    throw new Error(`bun ${SKILLS_UPDATE_SCRIPT.join(" ")} failed`)
  }

  return { actions, packages, skills: changedSkills({ after: readSkillsLock(root), before }) }
}

export const writeUpdates = ({ path, updates }: { readonly path: string; readonly updates: Updates }): void => {
  writeFileSync(path, JSON.stringify(updates))
}

export const readUpdates = (path: string): Updates => updatesSchema.parse(JSON.parse(readFileSync(path, "utf8")))

export const reportUpdates = async (root = process.cwd()): Promise<void> => {
  const [mode, path] = argumentsSchema.parse(scriptArguments())
  const file = resolve(root, path)

  if (mode === UPDATES_REPORT_MODE.FIND) {
    const updates = await findUpdates({
      latestOf: latestVersion(readMinimumReleaseAge(root)),
      releaseOf: latestRelease,
      root,
      updateSkills: () => runCommand({ args: SKILLS_UPDATE_SCRIPT, command: process.execPath, cwd: root }).status,
    })
    writeUpdates({ path: file, updates })
    console.log(
      `${String(updates.packages.length)} packages, ${String(updates.skills.length)} skills and ${String(updates.actions.length)} GitHub Actions have updates.`,
    )
  } else {
    console.log(
      `Issue "${UPDATES_ISSUE_TITLE}": ${syncIssue({ gh: (args) => runCommand({ args, capture: true, command: systemExecutable({ name: SYSTEM_EXECUTABLE.GH }) }), updates: readUpdates(file) })}.`,
    )
  }
}

await runProgram({ main: reportUpdates, meta: import.meta })
