import { existsSync, lstatSync, mkdirSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs"
import { delimiter, join } from "node:path"
import process from "node:process"

import { SYSTEM_DIRECTORIES } from "../src/data/system-directories.ts"
import { SYSTEM_EXECUTABLE, systemExecutable } from "../src/lib/executables.ts"
import { readDependencies } from "./dependencies.ts"
import { FAILURE_EXIT_CODE, runCommand } from "./run-command.ts"
import { type SkillsLock, readSkillsLock, skillPackageVersions, writeRecordedVersions } from "./skills-lock.ts"

export const AGENTS_SKILLS = ".agents/skills"
export const CLAUDE_SKILLS = ".claude/skills"
export const UPDATE_ARGUMENT = "update"
export const SKILLS_INSTALL: readonly string[] = ["install"]
export const SKILLS_UPDATE: readonly string[] = ["update", "--project", "--yes"]
export const SKILLS_UPDATE_SCRIPT: readonly string[] = ["scripts/sync-skills.ts", UPDATE_ARGUMENT]

const SUCCESS_EXIT_CODE = 0
const LEGACY_AGENT_DIRECTORY = "agent"
const SKILL_FILE = "SKILL.md"
const OWN_SKILL = /^\.agents\/skills\/(?<name>[^/]+)\/SKILL\.md$/u

export const IGNORE_FILE = ".gitignore"
const FIXED_PATH = SYSTEM_DIRECTORIES.join(delimiter)

export type RunSkills = (args: readonly string[]) => number

export interface SyncResult {
  readonly failures: readonly string[]
  readonly summary: string
  readonly warnings: readonly string[]
}

export const linkTarget = (name: string): string => `../../${AGENTS_SKILLS}/${name}`

export const ownSkills = (root: string): string[] => {
  const locked = readSkillsLock(root)
  const listed = runCommand(
    systemExecutable(SYSTEM_EXECUTABLE.GIT),
    ["ls-files", "--cached", "--others", "--exclude-standard", AGENTS_SKILLS],
    {
      capture: true,
      cwd: root,
    },
  ).stdout

  return listed
    .split("\n")
    .flatMap((path) => OWN_SKILL.exec(path)?.groups?.["name"] ?? [])
    .filter((name) => !Object.hasOwn(locked, name))
}

export const vendorIgnore = (skills: SkillsLock): string =>
  `${Object.keys(skills)
    .toSorted((left, right) => left.localeCompare(right))
    .map((name) => `/${name}`)
    .join("\n")}\n`

const removeEntry = (path: string): void => {
  if (lstatSync(path).isSymbolicLink()) {
    unlinkSync(path)
    return
  }

  rmSync(path, { force: true, recursive: true })
}

const clearVendorEntries = (directory: string, own: readonly string[]): void => {
  mkdirSync(directory, { recursive: true })
  for (const name of readdirSync(directory).filter((entry) => entry !== IGNORE_FILE && !own.includes(entry))) {
    removeEntry(join(directory, name))
  }
}

const linkSkills = (root: string, names: readonly string[], own: readonly string[]): void => {
  const directory = join(root, CLAUDE_SKILLS)
  clearVendorEntries(directory, own)
  for (const name of names) {
    symlinkSync(linkTarget(name), join(directory, name))
  }
}

const writeVendorIgnores = (root: string, skills: SkillsLock): void => {
  for (const directory of [AGENTS_SKILLS, CLAUDE_SKILLS]) {
    writeFileSync(join(root, directory, IGNORE_FILE), vendorIgnore(skills))
  }
}

export const linkSkillsByName = (root: string, skills: SkillsLock, own: readonly string[] = []): SyncResult => {
  const names = Object.keys(skills).toSorted((left, right) => left.localeCompare(right))
  const restored = names.filter((name) => existsSync(join(root, AGENTS_SKILLS, name, SKILL_FILE)))
  linkSkills(root, restored, own)
  writeVendorIgnores(root, skills)

  return {
    failures: [],
    summary: `Restored ${String(restored.length)} skills to ${AGENTS_SKILLS}/<name> and linked each one into ${CLAUDE_SKILLS}/<name>.`,
    warnings: names
      .filter((name) => !restored.includes(name))
      .map((name) => `${name} was not restored by the skills CLI; run bunx skills add for it.`),
  }
}

export const syncSkills = ({
  own,
  root,
  run,
  update,
}: {
  own: readonly string[]
  root: string
  run: RunSkills
  update: boolean
}): SyncResult => {
  clearVendorEntries(join(root, AGENTS_SKILLS), own)
  rmSync(join(root, LEGACY_AGENT_DIRECTORY), { force: true, recursive: true })

  const commands = update ? [SKILLS_INSTALL, SKILLS_UPDATE] : [SKILLS_INSTALL]
  const failed = commands.find((args) => run(args) !== SUCCESS_EXIT_CODE)

  if (failed !== undefined) {
    return { failures: [`skills ${failed.join(" ")} failed`], summary: "", warnings: [] }
  }

  const result = linkSkillsByName(root, readSkillsLock(root), own)

  if (update) {
    writeRecordedVersions(root, skillPackageVersions(readDependencies(root)))
  }

  return result
}

if (import.meta.main) {
  const run: RunSkills = (args) =>
    runCommand(process.execPath, ["x", "--bun", "skills", ...args], { env: { ...process.env, PATH: FIXED_PATH } }).status
  const { failures, summary, warnings } = syncSkills({
    own: ownSkills(process.cwd()),
    root: process.cwd(),
    run,
    update: process.argv.includes(UPDATE_ARGUMENT),
  })

  for (const warning of warnings) {
    console.warn(`! ${warning}`)
  }

  if (summary.length > 0) {
    console.log(`\n✓ ${summary}`)
  }

  if (failures.length > 0) {
    console.error(`\n✗ ${failures.join("\n✗ ")}`)
    process.exit(FAILURE_EXIT_CODE)
  }
}
