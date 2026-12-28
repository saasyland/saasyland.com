import { existsSync, lstatSync, mkdirSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs"
import { delimiter, join } from "node:path"
import process from "node:process"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"

import { readDependencies } from "~/src/lib/dependencies/packages"
import { linkTarget } from "~/src/lib/dependencies/skills"
import { ownSkills, readSkillsLock, skillPackageVersions, vendorIgnore, writeRecordedVersions } from "~/src/lib/dependencies/skills-lock"
import { runCommand, runProgram } from "~/src/lib/programs/executables"

const LEGACY_AGENT_DIRECTORY = "agent"
const FIXED_PATH = PROGRAMS.DIRECTORIES.join(delimiter)

type RunSkills = (args: readonly string[]) => number

interface SyncResult {
  readonly failure?: string
  readonly summary?: string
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
  for (const name of readdirSync(directory).filter((entry) => entry !== SKILLS.IGNORE_FILE && !own.includes(entry))) {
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
  const directory = join(root, SKILLS.CLAUDE_DIRECTORY)
  clearVendorEntries({ directory, own })
  for (const name of names) {
    symlinkSync(linkTarget(name), join(directory, name))
  }
}

const writeVendorIgnores = ({ root, skills }: { readonly root: string; readonly skills: Dependencies["skillsLock"] }): void => {
  for (const directory of [AGENT_FILES.AGENTS.SKILLS, SKILLS.CLAUDE_DIRECTORY]) {
    writeFileSync(join(root, directory, SKILLS.IGNORE_FILE), vendorIgnore(skills))
  }
}

export const linkSkillsByName = ({
  own,
  root,
  skills,
}: {
  readonly own: readonly string[]
  readonly root: string
  readonly skills: Dependencies["skillsLock"]
}): SyncResult => {
  const names = Object.keys(skills).toSorted((left, right) => left.localeCompare(right))
  const restored = names.filter((name) => existsSync(join(root, AGENT_FILES.AGENTS.SKILLS, name, AGENT_FILES.SKILL.FILE)))
  linkSkills({ names: restored, own, root })
  writeVendorIgnores({ root, skills })

  return {
    summary: `Restored ${restored.length} skills to ${AGENT_FILES.AGENTS.SKILLS}/<name> and linked each one into ${SKILLS.CLAUDE_DIRECTORY}/<name>.`,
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
  clearVendorEntries({ directory: join(root, AGENT_FILES.AGENTS.SKILLS), own })
  rmSync(join(root, LEGACY_AGENT_DIRECTORY), { force: true, recursive: true })

  const commands = update ? [SKILLS.CLI_ARGUMENTS.INSTALL, SKILLS.CLI_ARGUMENTS.UPDATE] : [SKILLS.CLI_ARGUMENTS.INSTALL]
  const failed = commands.find((args) => run(args) !== PROGRAMS.EXIT_CODE.SUCCESS)

  if (failed) {
    return { failure: `skills ${failed.join(" ")} failed`, warnings: [] }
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
    update: process.argv.includes(SKILLS.UPDATE_ARGUMENT),
  })

  for (const warning of warnings) {
    console.warn(`! ${warning}`)
  }

  if (summary) {
    console.log(`\n✓ ${summary}`)
  }

  if (failure) {
    console.error(`\n✗ ${failure}`)
    process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
  }
}

runProgram({ main, meta: import.meta })
