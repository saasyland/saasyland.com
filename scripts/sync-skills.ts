import { existsSync, lstatSync, mkdirSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs"
import { delimiter, join } from "node:path"
import process from "node:process"

import { AGENTS_SKILLS, SKILL_FILE } from "~/src/modules/_core/constants/agent-files"

import { readDependencies } from "~/src/lib/dependencies/packages"
import { CLAUDE_SKILLS, IGNORE_FILE, UPDATE_ARGUMENT, linkTarget } from "~/src/lib/dependencies/skills"
import {
  type SkillsLock,
  ownSkills,
  readSkillsLock,
  skillPackageVersions,
  vendorIgnore,
  writeRecordedVersions,
} from "~/src/lib/dependencies/skills-lock"
import { FAILURE_EXIT_CODE, SUCCESS_EXIT_CODE, SYSTEM_DIRECTORIES, runCommand, runProgram } from "~/src/lib/programs/executables"

export const SKILLS_INSTALL: readonly string[] = ["install"]
export const SKILLS_UPDATE: readonly string[] = ["update", "--project", "--yes"]

const LEGACY_AGENT_DIRECTORY = "agent"
const FIXED_PATH = SYSTEM_DIRECTORIES.join(delimiter)

export type RunSkills = (args: readonly string[]) => number

export interface SyncResult {
  readonly failure: string
  readonly summary: string
  readonly warnings: readonly string[]
}

const removeEntry = (path: string): void => {
  if (lstatSync(path).isSymbolicLink()) {
    unlinkSync(path)

    return
  }

  rmSync(path, { force: true, recursive: true })
}

const clearVendorEntries = ({ directory, own }: { readonly directory: string; readonly own: readonly string[] }): void => {
  mkdirSync(directory, { recursive: true })
  for (const name of readdirSync(directory).filter((entry) => entry !== IGNORE_FILE && !own.includes(entry))) {
    removeEntry(join(directory, name))
  }
}

const linkSkills = ({
  names,
  own,
  root,
}: {
  readonly names: readonly string[]
  readonly own: readonly string[]
  readonly root: string
}): void => {
  const directory = join(root, CLAUDE_SKILLS)
  clearVendorEntries({ directory, own })
  for (const name of names) {
    symlinkSync(linkTarget(name), join(directory, name))
  }
}

const writeVendorIgnores = ({ root, skills }: { readonly root: string; readonly skills: SkillsLock }): void => {
  for (const directory of [AGENTS_SKILLS, CLAUDE_SKILLS]) {
    writeFileSync(join(root, directory, IGNORE_FILE), vendorIgnore(skills))
  }
}

export const linkSkillsByName = ({
  own,
  root,
  skills,
}: {
  readonly own: readonly string[]
  readonly root: string
  readonly skills: SkillsLock
}): SyncResult => {
  const names = Object.keys(skills).toSorted((left, right) => left.localeCompare(right))
  const restored = names.filter((name) => existsSync(join(root, AGENTS_SKILLS, name, SKILL_FILE)))
  linkSkills({ names: restored, own, root })
  writeVendorIgnores({ root, skills })

  return {
    failure: "",
    summary: `Restored ${restored.length} skills to ${AGENTS_SKILLS}/<name> and linked each one into ${CLAUDE_SKILLS}/<name>.`,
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
  readonly own: readonly string[]
  readonly root: string
  readonly run: RunSkills
  readonly update: boolean
}): SyncResult => {
  clearVendorEntries({ directory: join(root, AGENTS_SKILLS), own })
  rmSync(join(root, LEGACY_AGENT_DIRECTORY), { force: true, recursive: true })

  const commands = update ? [SKILLS_INSTALL, SKILLS_UPDATE] : [SKILLS_INSTALL]
  const failed = commands.find((args) => run(args) !== SUCCESS_EXIT_CODE)

  if (failed) {
    return { failure: `skills ${failed.join(" ")} failed`, summary: "", warnings: [] }
  }

  const result = linkSkillsByName({ own, root, skills: readSkillsLock(root) })

  if (update) {
    writeRecordedVersions({ root, versions: skillPackageVersions(readDependencies(root)) })
  }

  return result
}

const runSkills: RunSkills = (args) =>
  runCommand({ args: ["x", "--bun", "skills", ...args], command: process.execPath, env: { ...process.env, PATH: FIXED_PATH } }).status

const main = (): void => {
  const { failure, summary, warnings } = syncSkills({
    own: ownSkills(process.cwd()),
    root: process.cwd(),
    run: runSkills,
    update: process.argv.includes(UPDATE_ARGUMENT),
  })

  for (const warning of warnings) {
    console.warn(`! ${warning}`)
  }

  if (summary !== "") {
    console.log(`\n✓ ${summary}`)
  }

  if (failure !== "") {
    console.error(`\n✗ ${failure}`)
    process.exitCode = FAILURE_EXIT_CODE
  }
}

runProgram({ main, meta: import.meta })
