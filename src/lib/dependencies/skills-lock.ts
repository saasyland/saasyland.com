import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, posix } from "node:path"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"
import { dependenciesZodSchemas } from "~/src/modules/_core/zod/dependencies"

import { runCommand, systemExecutable } from "~/src/lib/programs/executables"

const JSON_INDENT = 2
const WILDCARD = "*"
const SCOPE_WILDCARD = `/${WILDCARD}`

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"))

export const readSkillsLock = (root: string): Dependencies["skillsLock"] =>
  dependenciesZodSchemas.skillsLock.parse(readJson(join(root, SKILLS.LOCK_FILE))).skills

export const ownSkills = (root: string): string[] => {
  const locked = readSkillsLock(root)
  const { stdout } = runCommand({
    args: ["ls-files", "--cached", "--others", "--exclude-standard", AGENT_FILES.AGENTS.SKILLS],
    capture: true,
    command: systemExecutable({ name: PROGRAMS.SYSTEM.GIT }),
    cwd: root,
  })

  return stdout
    .split("\n")
    .filter((path) => posix.basename(path) === AGENT_FILES.SKILL.FILE && posix.dirname(posix.dirname(path)) === AGENT_FILES.AGENTS.SKILLS)
    .map((path) => posix.basename(posix.dirname(path)))
    .filter((name) => !Object.hasOwn(locked, name))
}

export const vendorIgnore = (skills: Dependencies["skillsLock"]): string =>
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
  readonly dependencies: readonly Dependencies["dependency"][]
  readonly patterns: readonly string[]
}): Dependencies["dependency"][] => dependencies.filter(({ name }) => patterns.some((pattern) => matchesPackage({ name, pattern })))

export const skillPackageVersions = (dependencies: readonly Dependencies["dependency"][]): Dependencies["packageVersions"] => {
  const documented = Object.values(SKILLS.SOURCES).flatMap(({ packages }) => documentedDependencies({ dependencies, patterns: packages }))
  const versions = documented.map(({ name, version }) => [name, version] as const).toSorted(([left], [right]) => left.localeCompare(right))

  return Object.fromEntries(versions)
}

export const readRecordedVersions = (root: string): Dependencies["packageVersions"] => {
  const path = join(root, SKILLS.PACKAGES_FILE)

  return existsSync(path) ? dependenciesZodSchemas.recordedVersions.parse(readJson(path)) : {}
}

export const writeRecordedVersions = ({
  root,
  versions,
}: {
  readonly root: string
  readonly versions: Dependencies["packageVersions"]
}): void => {
  const path = join(root, SKILLS.PACKAGES_FILE)

  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(versions, undefined, JSON_INDENT)}\n`)
}
