import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import process from "node:process"
import type * as zod from "zod"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Ci } from "~/src/modules/_core/types/ci"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { latestRelease, outdatedActions } from "~/src/lib/dependencies/github-actions"
import {
  isUpdatedByCommand,
  latestVersion,
  outdatedDependencies,
  readDependencies,
  readMinimumReleaseAge,
} from "~/src/lib/dependencies/packages"
import { readSkillsLock } from "~/src/lib/dependencies/skills-lock"
import { jsonFileText } from "~/src/lib/encoding/json-file"
import { runCommand, runProgramAsync, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"
import { readJson } from "~/src/lib/programs/read-json"

const SHORT_COMMIT_LENGTH = 7
const UNKNOWN_COMMIT = "unknown"

const shortCommit = (commit = UNKNOWN_COMMIT): string => commit.slice(0, SHORT_COMMIT_LENGTH)

export const changedSkills = ({
  after,
  before,
}: {
  readonly after: Dependencies["skillsLock"]
  readonly before: Dependencies["skillsLock"]
}): zod.infer<typeof ciZodSchemas.skillChange>[] =>
  Object.entries(before).flatMap(([name, entry]) => {
    const updated = after[name]

    if (!updated || updated.computedHash === entry.computedHash) {
      return []
    }

    return [{ from: shortCommit(entry.commit), name, source: entry.source, to: shortCommit(updated.commit) }]
  })

const packageRow = (dependency: Dependencies["outdatedDependency"]): string => {
  const how = isUpdatedByCommand(dependency) ? `\`${DEPENDENCIES.UPDATES.COMMAND}\`` : "by hand: pinned"

  return `| \`${dependency.name}\` | ${dependency.version} | ${dependency.latest} | ${how} |`
}

const updateTable = ({
  columns,
  rows,
  title,
}: {
  readonly columns: readonly string[]
  readonly rows: readonly string[]
  readonly title: string
}): string[] => {
  if (rows.length === 0) {
    return []
  }

  return [[`## ${title}`, "", `| ${columns.join(" | ")} |`, `| ${columns.map(() => "---").join(" | ")} |`, ...rows].join("\n")]
}

export const issueBody = ({ actions, packages, skills }: Ci["updates"]): string => {
  const sections = [
    `Run \`${DEPENDENCIES.UPDATES.COMMAND}\` on a branch, then \`bun run check\`, \`bun run test:coverage\` and \`bun run build:test\`. It updates the dependencies, the agent skills and the GitHub Actions together. A pinned package moves by hand: read why it is pinned in the Dependencies docs first.`,
    ...updateTable({
      columns: ["Package", "Installed", "Latest", "Update"],
      rows: packages.map((dependency) => packageRow(dependency)),
      title: "Packages",
    }),
    ...updateTable({
      columns: ["Skill", "Source", "Locked", "Latest"],
      rows: skills.map(({ from, name, source, to }) => `| \`${name}\` | \`${source}\` | ${from} | ${to} |`),
      title: "Agent skills",
    }),
    ...updateTable({
      columns: ["Action", "Pinned", "Latest"],
      rows: actions.map(({ from, name, to }) => `| \`${name}\` | ${from} | ${to} |`),
      title: "GitHub Actions",
    }),
  ]

  return `${sections.join("\n\n")}\n`
}

const ghOutput = ({ args, gh }: { readonly args: readonly string[]; readonly gh: Ci["gh"] }): string => {
  const { status, stdout } = gh(args)

  if (status === PROGRAMS.EXIT_CODE.SUCCESS) {
    return stdout
  }

  throw new Error(`gh ${args.join(" ")} failed`)
}

export const syncIssue = ({ gh, updates }: { readonly gh: Ci["gh"]; readonly updates: Ci["updates"] }) => {
  const open = ciZodSchemas.issues
    .parse(
      JSON.parse(
        ghOutput({
          args: ["issue", "list", "--state", "open", "--search", `${DEPENDENCIES.UPDATES.ISSUE_TITLE} in:title`, "--json", "number,title"],
          gh,
        }),
      ),
    )
    .find(({ title }) => title === DEPENDENCIES.UPDATES.ISSUE_TITLE)
  const pending = updates.actions.length > 0 || updates.packages.length > 0 || updates.skills.length > 0

  if (open && pending) {
    ghOutput({ args: ["issue", "edit", String(open.number), "--body", issueBody(updates)], gh })

    return DEPENDENCIES.UPDATES.ISSUE_ACTION.UPDATED
  }

  if (pending) {
    ghOutput({ args: ["issue", "create", "--title", DEPENDENCIES.UPDATES.ISSUE_TITLE, "--body", issueBody(updates)], gh })

    return DEPENDENCIES.UPDATES.ISSUE_ACTION.CREATED
  }

  if (open) {
    ghOutput({ args: ["issue", "close", String(open.number), "--comment", DEPENDENCIES.UPDATES.UP_TO_DATE_COMMENT], gh })

    return DEPENDENCIES.UPDATES.ISSUE_ACTION.CLOSED
  }

  return DEPENDENCIES.UPDATES.ISSUE_ACTION.NONE
}

export const findUpdates = async ({
  latestOf,
  releaseOf,
  root,
  updateSkills,
}: {
  readonly latestOf: Dependencies["latestVersion"]
  readonly releaseOf: Dependencies["latestRelease"]
  readonly root: string
  readonly updateSkills: () => number
}): Promise<Ci["updates"]> => {
  const packages = await outdatedDependencies({ dependencies: readDependencies(root), latestOf })
  const actions = outdatedActions({ latestOf: releaseOf, root })
  const before = readSkillsLock(root)

  if (updateSkills() === PROGRAMS.EXIT_CODE.SUCCESS) {
    return { actions, packages, skills: changedSkills({ after: readSkillsLock(root), before }) }
  }

  throw new Error(`bun ${SKILLS.UPDATE_SCRIPT.join(" ")} failed`)
}

export const writeUpdates = ({ path, updates }: { readonly path: string; readonly updates: Ci["updates"] }): void => {
  writeFileSync(path, jsonFileText(updates))
}

export const readUpdates = (path: string): Ci["updates"] => readJson({ path, schema: ciZodSchemas.updates })

export const reportUpdates = async (root = process.cwd()): Promise<void> => {
  const [mode, path] = ciZodSchemas.reportUpdatesArguments.parse(scriptArguments())
  const file = resolve(root, path)

  if (mode === DEPENDENCIES.UPDATES.REPORT_MODE.FIND) {
    const updates = await findUpdates({
      latestOf: latestVersion(readMinimumReleaseAge(root)),
      releaseOf: latestRelease,
      root,
      updateSkills: () => runCommand({ args: SKILLS.UPDATE_SCRIPT, command: process.execPath, cwd: root }).status,
    })
    writeUpdates({ path: file, updates })
    console.log(
      `${updates.packages.length} packages, ${updates.skills.length} skills and ${updates.actions.length} GitHub Actions have updates.`,
    )
  } else {
    console.log(
      `Issue "${DEPENDENCIES.UPDATES.ISSUE_TITLE}": ${syncIssue({ gh: (args) => runCommand({ args, capture: true, command: systemExecutable({ name: PROGRAMS.SYSTEM.GH }) }), updates: readUpdates(file) })}.`,
    )
  }
}

await runProgramAsync({ main: reportUpdates, meta: import.meta })
