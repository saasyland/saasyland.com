import { existsSync, mkdirSync, rmSync, symlinkSync } from "node:fs"
import { delimiter, join } from "node:path"
import process from "node:process"

import { SYSTEM_DIRECTORIES } from "~/src/platform/executables"

import { readDependencies } from "~/scripts/dependencies"
import { FAILURE_EXIT_CODE, runCommand } from "~/scripts/run-command"
import { type SkillsLock, readSkillsLock, skillPackageVersions, writeRecordedVersions } from "~/scripts/skills-lock"

export const AGENTS_SKILLS = ".agents/skills"
export const CLAUDE_SKILLS = ".claude/skills"
export const UPDATE_ARGUMENT = "update"
export const SKILLS_INSTALL: readonly string[] = ["install"]
export const SKILLS_UPDATE: readonly string[] = ["update", "--project", "--yes"]
export const SKILLS_UPDATE_SCRIPT: readonly string[] = ["scripts/sync-skills.ts", UPDATE_ARGUMENT]

const SUCCESS_EXIT_CODE = 0
const LEGACY_AGENT_DIRECTORY = "agent"
const SKILL_FILE = "SKILL.md"
const FIXED_PATH = SYSTEM_DIRECTORIES.join(delimiter)

export type RunSkills = (args: readonly string[]) => number

export interface SyncResult {
  readonly failures: readonly string[]
  readonly summary: string
  readonly warnings: readonly string[]
}

export const linkTarget = (name: string): string => `../../${AGENTS_SKILLS}/${name}`

const linkSkills = (root: string, names: readonly string[]): void => {
  const directory = join(root, CLAUDE_SKILLS)
  rmSync(directory, { force: true, recursive: true })
  mkdirSync(directory, { recursive: true })
  for (const name of names) {
    symlinkSync(linkTarget(name), join(directory, name))
  }
}

export const linkSkillsByName = (root: string, skills: SkillsLock): SyncResult => {
  const names = Object.keys(skills).toSorted((left, right) => left.localeCompare(right))
  const restored = names.filter((name) => existsSync(join(root, AGENTS_SKILLS, name, SKILL_FILE)))
  linkSkills(root, restored)

  return {
    failures: [],
    summary: `Restored ${String(restored.length)} skills to ${AGENTS_SKILLS}/<name> and linked each one into ${CLAUDE_SKILLS}/<name>.`,
    warnings: names
      .filter((name) => !restored.includes(name))
      .map((name) => `${name} was not restored by the skills CLI; run bunx skills add for it.`),
  }
}

export const syncSkills = ({ root, run, update }: { root: string; run: RunSkills; update: boolean }): SyncResult => {
  rmSync(join(root, AGENTS_SKILLS), { force: true, recursive: true })
  rmSync(join(root, LEGACY_AGENT_DIRECTORY), { force: true, recursive: true })

  const commands = update ? [SKILLS_INSTALL, SKILLS_UPDATE] : [SKILLS_INSTALL]
  const failed = commands.find((args) => run(args) !== SUCCESS_EXIT_CODE)

  if (failed !== undefined) {
    return { failures: [`skills ${failed.join(" ")} failed`], summary: "", warnings: [] }
  }

  const result = linkSkillsByName(root, readSkillsLock(root))

  if (update) {
    writeRecordedVersions(root, skillPackageVersions(readDependencies(root)))
  }

  return result
}

if (import.meta.main) {
  const run: RunSkills = (args) =>
    runCommand(process.execPath, ["x", "--bun", "skills", ...args], { env: { ...process.env, PATH: FIXED_PATH } }).status
  const { failures, summary, warnings } = syncSkills({ root: process.cwd(), run, update: process.argv.includes(UPDATE_ARGUMENT) })

  for (const warning of warnings) {
    console.warn(`! ${warning}`)
  }

  if (summary.length > 0) {
    console.log(`\n✓ ${summary}`)
  }

  if (failures.length > 0) {
    console.error(`\n✗ ${failures.join("\n✗ ")}`)
    process.exitCode = FAILURE_EXIT_CODE
  }
}
