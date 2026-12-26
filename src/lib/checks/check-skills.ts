import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { createHash } from "node:crypto"
import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync, realpathSync, statSync } from "node:fs"
import { join, sep } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { AGENTS_SKILLS, SKILL_FILE } from "~/src/modules/_core/constants/agent-files"

import { BUN_LOCK, type Dependency, PACKAGE_JSON, readDependencies } from "~/src/lib/dependencies/packages"
import { CLAUDE_SKILLS, IGNORE_FILE, SKILL_DESCRIPTION_BUDGET, SKILL_SOURCES, linkTarget } from "~/src/lib/dependencies/skills"
import {
  type PackageVersions,
  SKILLS_LOCK,
  SKILLS_SYNC_COMMAND,
  SKILLS_UPDATE_COMMAND,
  SKILL_PACKAGES,
  type SkillsLock,
  documentedDependencies,
  ownSkills,
  readRecordedVersions,
  readSkillsLock,
  skillPackageVersions,
  vendorIgnore,
} from "~/src/lib/dependencies/skills-lock"
import { runProgram } from "~/src/lib/programs/executables"
import { reportProblems } from "~/src/lib/programs/report-problems"

const PATH_SEPARATOR = "/"
const HASH_SEPARATOR = "\0"
const WINDOWS_LINE_ENDING = "\r\n"
const LINE_ENDING = "\n"
const NUL_BYTE = 0
const EXCLUDED_FILES = new Set(["metadata.json"])
const EXCLUDED_DIRECTORIES = new Set([".git", "__pycache__", "__pypackages__"])

const skillFrontmatterSchema = zod.object({
  description: zod.string().min(1),
  "disable-model-invocation": zod.boolean().default(false),
})

interface SkillFile {
  readonly content: Buffer
  readonly path: Buffer
}

const isExcluded = ({ isDirectory, name }: { readonly isDirectory: boolean; readonly name: string }): boolean =>
  EXCLUDED_FILES.has(name) || (isDirectory && EXCLUDED_DIRECTORIES.has(name))

const normalizeLineEndings = (content: Buffer): Buffer => {
  if (content.includes(NUL_BYTE) || !content.includes(WINDOWS_LINE_ENDING)) {
    return content
  }

  return Buffer.from(content.toString("latin1").replaceAll(WINDOWS_LINE_ENDING, LINE_ENDING), "latin1")
}

const isInside = ({ path, root }: { readonly path: string; readonly root: string }): boolean =>
  path === root || path.startsWith(`${root}${sep}`)

interface Walk {
  readonly ancestors: ReadonlySet<string>
  readonly prefix: string
  readonly root: string
}

const collectFiles = ({
  directory,
  walk: { ancestors, prefix, root },
}: {
  readonly directory: string
  readonly walk: Walk
}): SkillFile[] => {
  const real = realpathSync(directory)

  if (ancestors.has(real)) {
    return []
  }

  const branch = new Set(ancestors).add(real)

  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name)
    const path = `${prefix}${entry.name}`
    const linked = entry.isSymbolicLink() && existsSync(fullPath) && isInside({ path: realpathSync(fullPath), root })

    if (isExcluded({ isDirectory: entry.isDirectory(), name: entry.name }) || (entry.isSymbolicLink() && !linked)) {
      return []
    }

    const isDirectory = linked ? statSync(fullPath).isDirectory() : entry.isDirectory()

    if (isDirectory && isExcluded({ isDirectory: true, name: entry.name })) {
      return []
    }

    if (isDirectory) {
      return collectFiles({ directory: fullPath, walk: { ancestors: branch, prefix: `${path}${PATH_SEPARATOR}`, root } })
    }

    return linked || entry.isFile() ? [{ content: normalizeLineEndings(readFileSync(fullPath)), path: Buffer.from(path, "utf8") }] : []
  })
}

export const skillFolderHash = (directory: string): string => {
  const hash = createHash("sha256")
  const files = collectFiles({ directory, walk: { ancestors: new Set(), prefix: "", root: realpathSync(directory) } }).toSorted(
    (left, right) => Buffer.compare(left.path, right.path),
  )
  for (const { content, path } of files) {
    hash.update(path)
    hash.update(HASH_SEPARATOR)
    hash.update(String(content.length))
    hash.update(HASH_SEPARATOR)
    hash.update(content)
  }

  return hash.digest("hex")
}

const isSkillSource = (source: string): boolean => Object.hasOwn(SKILL_SOURCES, source)

export const sourceProblems = (skills: SkillsLock): string[] => {
  const locked = new Set(Object.values(skills).map(({ source }) => source))

  return [
    ...[...locked]
      .filter((source) => !isSkillSource(source))
      .map(
        (source) =>
          `${source} is in ${SKILLS_LOCK} but not in SKILL_SOURCES (src/lib/dependencies/skills.ts): add the packages its skills document`,
      ),
    ...Object.keys(SKILL_SOURCES)
      .filter((source) => !locked.has(source))
      .map((source) => `${source} is in SKILL_SOURCES but no skill in ${SKILLS_LOCK} comes from it: remove it`),
  ]
}

const versionProblem = ({
  current,
  name,
  recorded,
}: {
  readonly current: string | undefined
  readonly name: string
  readonly recorded: string | undefined
}): string[] => {
  if (current === recorded) {
    return []
  }

  if (current && recorded) {
    return [`${name} is ${current} in ${BUN_LOCK}, but the agent skills were last updated for ${recorded}: run ${SKILLS_UPDATE_COMMAND}`]
  }

  if (current) {
    return [`${name} ${current} has no version in ${SKILL_PACKAGES}: run ${SKILLS_UPDATE_COMMAND}`]
  }

  return [`${SKILL_PACKAGES} records ${name}, which no skill source documents: run ${SKILLS_UPDATE_COMMAND}`]
}

export const packageProblems = ({
  dependencies,
  recorded,
}: {
  readonly dependencies: readonly Dependency[]
  readonly recorded: PackageVersions
}): string[] => {
  const current = skillPackageVersions(dependencies)
  const names = [...new Set([...Object.keys(current), ...Object.keys(recorded)])].toSorted((left, right) => left.localeCompare(right))

  return [
    ...Object.entries(SKILL_SOURCES).flatMap(([source, { packages }]) =>
      packages
        .filter((pattern) => documentedDependencies({ dependencies, patterns: [pattern] }).length === 0)
        .map((pattern) => `${source} documents ${pattern}, which ${PACKAGE_JSON} does not list: remove it from SKILL_SOURCES`),
    ),
    ...names.flatMap((name) => versionProblem({ current: current[name], name, recorded: recorded[name] })),
  ]
}

const holdsNestedSkills = ({ directory, name }: { readonly directory: string; readonly name: string }): boolean =>
  statSync(join(directory, name)).isDirectory() &&
  readdirSync(join(directory, name)).some((child) => existsSync(join(directory, name, child, SKILL_FILE)))

const unexpectedEntry = ({ directory, name }: { readonly directory: string; readonly name: string }): string => {
  if (holdsNestedSkills({ directory, name })) {
    return `${AGENTS_SKILLS}/${name} holds skills a folder deeper than ${AGENTS_SKILLS}/<name>/${SKILL_FILE}, where agents do not find them: run ${SKILLS_SYNC_COMMAND}`
  }

  return `${AGENTS_SKILLS}/${name} is not in ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND}`
}

const linksToSkill = ({ directory, name }: { readonly directory: string; readonly name: string }): boolean =>
  lstatSync(join(directory, name)).isSymbolicLink() && readlinkSync(join(directory, name)) === linkTarget(name)

const isVendorEntry = ({ name, own }: { readonly name: string; readonly own: readonly string[] }): boolean =>
  name !== IGNORE_FILE && !own.includes(name)

const linkProblems = ({
  names,
  own,
  root,
}: {
  readonly names: readonly string[]
  readonly own: readonly string[]
  readonly root: string
}): string[] => {
  const directory = join(root, CLAUDE_SKILLS)

  if (existsSync(directory)) {
    const locked = new Set(names)
    const present = new Set(readdirSync(directory))

    return [
      ...names
        .filter((name) => !present.has(name) || !linksToSkill({ directory, name }))
        .map((name) => `${CLAUDE_SKILLS}/${name} does not link to ${AGENTS_SKILLS}/${name}: run ${SKILLS_SYNC_COMMAND}`),
      ...[...present]
        .filter((name) => !locked.has(name) && isVendorEntry({ name, own }))
        .map((name) => `${CLAUDE_SKILLS}/${name} is not a locked skill: run ${SKILLS_SYNC_COMMAND}`),
    ]
  }

  return [`${CLAUDE_SKILLS} is missing: run ${SKILLS_SYNC_COMMAND}`]
}

const installedSkillProblem = ({
  directory,
  hash,
  name,
}: {
  readonly directory: string
  readonly hash: string
  readonly name: string
}): string[] => {
  const path = join(directory, name)

  if (!existsSync(join(path, SKILL_FILE))) {
    return [`${AGENTS_SKILLS}/${name}/${SKILL_FILE} is missing: run ${SKILLS_SYNC_COMMAND}`]
  }

  if (skillFolderHash(path) === hash) {
    return []
  }

  return [`${AGENTS_SKILLS}/${name} differs from ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND} to restore it`]
}

interface Description {
  readonly length: number
  readonly problems: readonly string[]
}

const skillDescription = ({ directory, name }: { readonly directory: string; readonly name: string }): Description => {
  const source = readFileSync(join(directory, name, SKILL_FILE), "utf8")
  const parsed = skillFrontmatterSchema.safeParse(frontmatter(source).data)

  if (parsed.success) {
    return { length: parsed.data["disable-model-invocation"] ? 0 : parsed.data.description.length, problems: [] }
  }

  return { length: 0, problems: [`${AGENTS_SKILLS}/${name}/${SKILL_FILE} has no description, so agents cannot tell when to use it`] }
}

export const descriptionProblems = ({ directory, names }: { readonly directory: string; readonly names: readonly string[] }): string[] => {
  const descriptions = names
    .filter((name) => existsSync(join(directory, name, SKILL_FILE)))
    .map((name) => skillDescription({ directory, name }))
  const characters = descriptions.reduce((total, { length }) => total + length, 0)
  const problems = descriptions.flatMap((description) => description.problems)

  if (characters <= SKILL_DESCRIPTION_BUDGET) {
    return problems
  }

  return [
    ...problems,
    `The skills' descriptions take ${characters} characters, more than the ${SKILL_DESCRIPTION_BUDGET} that fit in an agent's skill listing: drop skills from ${SKILLS_LOCK}`,
  ]
}

export const ignoreFileProblems = ({ root, skills }: { readonly root: string; readonly skills: SkillsLock }): string[] =>
  [AGENTS_SKILLS, CLAUDE_SKILLS]
    .filter((directory) => {
      const path = join(root, directory, IGNORE_FILE)

      return !existsSync(path) || readFileSync(path, "utf8") !== vendorIgnore(skills)
    })
    .map((directory) => `${directory}/${IGNORE_FILE} must ignore exactly the skills in ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND}`)

export const installProblems = ({
  own,
  root,
  skills,
}: {
  readonly own: readonly string[]
  readonly root: string
  readonly skills: SkillsLock
}): string[] => {
  const directory = join(root, AGENTS_SKILLS)
  const names = Object.keys(skills).toSorted((left, right) => left.localeCompare(right))

  if (names.some((name) => existsSync(join(directory, name)))) {
    return [
      ...Object.entries(skills).flatMap(([name, { computedHash }]) => installedSkillProblem({ directory, hash: computedHash, name })),
      ...readdirSync(directory)
        .filter((name) => !Object.hasOwn(skills, name) && isVendorEntry({ name, own }))
        .map((name) => unexpectedEntry({ directory, name })),
      ...linkProblems({ names, own, root }),
      ...descriptionProblems({ directory, names: [...names, ...own] }),
    ]
  }

  return descriptionProblems({ directory, names: own })
}

export const skillProblems = (root: string): string[] => {
  const skills = readSkillsLock(root)

  return [
    ...sourceProblems(skills),
    ...packageProblems({ dependencies: readDependencies(root), recorded: readRecordedVersions(root) }),
    ...ignoreFileProblems({ root, skills }),
    ...installProblems({ own: ownSkills(root), root, skills }),
  ]
}

const PASSED = "✅ The agent skills match their lock."

export const checkSkills = (root = process.cwd()): void => {
  reportProblems({ passed: PASSED, problems: skillProblems(root), title: "✗ The agent skills drifted from their lock:" })
}

runProgram({ main: checkSkills, meta: import.meta })
