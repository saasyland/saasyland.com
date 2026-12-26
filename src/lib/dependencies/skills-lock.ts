import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, posix } from "node:path"
import * as zod from "zod"

import { AGENTS_SKILLS, SKILL_FILE } from "~/src/modules/_core/constants/agent-files"

import type { Dependency } from "~/src/lib/dependencies/packages"
import { SKILL_SOURCES } from "~/src/lib/dependencies/skills"
import { SYSTEM_EXECUTABLE, runCommand, systemExecutable } from "~/src/lib/programs/executables"

export const SKILLS_LOCK = "skills-lock.json"
export const SKILL_PACKAGES = "src/lib/dependencies/skills-packages.json"
export const SKILLS_UPDATE_COMMAND = "bun run skills:update"
export const SKILLS_SYNC_COMMAND = "bun run skills:sync"

const JSON_INDENT = 2
const WILDCARD = "*"
const SCOPE_WILDCARD = `/${WILDCARD}`

const lockedSkillSchema = zod.object({
  commit: zod.string().optional(),
  computedHash: zod.string(),
  skillPath: zod.string(),
  source: zod.string(),
})
const skillsLockSchema = zod.object({ skills: zod.record(zod.string(), lockedSkillSchema) })
const recordedVersionsSchema = zod.record(zod.string(), zod.string())

export type LockedSkill = zod.infer<typeof lockedSkillSchema>

export type SkillsLock = Readonly<Record<string, LockedSkill>>

export type PackageVersions = Readonly<Record<string, string>>

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"))

export const readSkillsLock = (root: string): SkillsLock => skillsLockSchema.parse(readJson(join(root, SKILLS_LOCK))).skills

export const ownSkills = (root: string): string[] => {
  const locked = readSkillsLock(root)
  const { stdout } = runCommand({
    args: ["ls-files", "--cached", "--others", "--exclude-standard", AGENTS_SKILLS],
    capture: true,
    command: systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }),
    cwd: root,
  })

  return stdout
    .split("\n")
    .filter((path) => posix.basename(path) === SKILL_FILE && posix.dirname(posix.dirname(path)) === AGENTS_SKILLS)
    .map((path) => posix.basename(posix.dirname(path)))
    .filter((name) => !Object.hasOwn(locked, name))
}

export const vendorIgnore = (skills: SkillsLock): string =>
  `${Object.keys(skills)
    .toSorted((left, right) => left.localeCompare(right))
    .map((name) => `/${name}`)
    .join("\n")}\n`

const matchesPackage = ({ name, pattern }: { readonly name: string; readonly pattern: string }): boolean =>
  pattern.endsWith(SCOPE_WILDCARD) ? name.startsWith(pattern.replace(WILDCARD, "")) : name === pattern

export const documentedDependencies = ({
  dependencies,
  patterns,
}: {
  readonly dependencies: readonly Dependency[]
  readonly patterns: readonly string[]
}): Dependency[] => dependencies.filter(({ name }) => patterns.some((pattern) => matchesPackage({ name, pattern })))

export const skillPackageVersions = (dependencies: readonly Dependency[]): PackageVersions => {
  const documented = Object.values(SKILL_SOURCES).flatMap(({ packages }) => documentedDependencies({ dependencies, patterns: packages }))
  const versions = documented.map(({ name, version }) => [name, version] as const).toSorted(([left], [right]) => left.localeCompare(right))

  return Object.fromEntries(versions)
}

export const readRecordedVersions = (root: string): PackageVersions => {
  const path = join(root, SKILL_PACKAGES)

  return existsSync(path) ? recordedVersionsSchema.parse(readJson(path)) : {}
}

export const writeRecordedVersions = ({ root, versions }: { readonly root: string; readonly versions: PackageVersions }): void => {
  const path = join(root, SKILL_PACKAGES)

  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(versions, undefined, JSON_INDENT)}\n`)
}
