import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync } from "node:fs"
import { join } from "node:path"
import { parse } from "yaml"
import * as zod from "zod"

import { readSkillsLock } from "./skills-lock.ts"
import { AGENTS_SKILLS, CLAUDE_SKILLS, linkTarget, trackedSkills } from "./sync-skills.ts"

export const SKILL_FILE = "SKILL.md"
export const SKILL_SECTIONS = ["Read first", "Steps", "Done when", "Gotchas", "Enforced by", "Not covered by checks", "Docs"] as const
export const SKILL_DESCRIPTION_MAX_LENGTH = 250
export const SKILL_MAX_LINES = 150
export const SKILL_DOCS_DIRECTORY = "content/docs/agents/skills"
export const SKILL_DOCS_PATH = "/docs/agents/skills"

const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u
const FRONTMATTER = /^---\n(?<yaml>[\s\S]*?)\n---\n(?<body>[\s\S]*)$/u
const SECTION = /^## (?<title>.+)$/gmu
const LIST_CODE = /^- `(?<code>[^`]+)`/gmu
const INDEX_PAGE = "index"
const DEFAULT_LOCALE = "en-US"
const DOCS_META = /^meta\.(?<locale>[a-z]{2}-[A-Z]{2})\.json$/u
const AGENTS_DOCS = "content/docs/agents/"

const frontmatterSchema = zod.object({ description: zod.string().default(""), name: zod.string().default("") })

export interface OwnSkill {
  readonly body: string
  readonly description: string
  readonly folder: string
  readonly name: string
  readonly sections: readonly string[]
  readonly source: string
}

export const parseSkill = (folder: string, source: string): OwnSkill => {
  const { body = "", yaml = "" } = FRONTMATTER.exec(source)?.groups ?? {}
  const frontmatter = frontmatterSchema.parse(parse(yaml) ?? {})

  return {
    body,
    description: frontmatter.description,
    folder,
    name: frontmatter.name,
    sections: [...body.matchAll(SECTION)].map(({ groups }) => groups?.["title"] ?? ""),
    source,
  }
}

export const sectionOf = ({ body }: Pick<OwnSkill, "body">, title: string): string => {
  const [, after = ""] = body.split(`\n## ${title}\n`)
  const [section = ""] = after.split("\n## ")

  return section
}

export const listedCode = (section: string): string[] => [...section.matchAll(LIST_CODE)].map(({ groups }) => groups?.["code"] ?? "")

export const readOwnSkills = (root: string): OwnSkill[] => {
  const locked = readSkillsLock(root)

  return trackedSkills(root)
    .filter((name) => !Object.hasOwn(locked, name))
    .toSorted((left, right) => left.localeCompare(right))
    .map((folder) => parseSkill(folder, readFileSync(join(root, AGENTS_SKILLS, folder, SKILL_FILE), "utf8")))
}

export const skillPage = (name: string, locale: string): string => `${SKILL_DOCS_DIRECTORY}/${name}.${locale}.mdx`

const unless = (ok: boolean, message: string): string[] => (ok ? [] : [message])

export interface SkillRepository {
  readonly agents: string
  readonly locales: readonly string[]
  readonly codeProblems: (code: string, label: string) => string[]
  readonly linkOf: (name: string) => string
  readonly locked: ReadonlySet<string>
  readonly pages: readonly string[]
  readonly read: (path: string) => string
}

const formatProblems = (skill: OwnSkill): string[] => {
  const label = `${AGENTS_SKILLS}/${skill.folder}/${SKILL_FILE}`
  const lines = skill.source.trimEnd().split("\n").length
  const described = skill.description.length > 0 && skill.description.length <= SKILL_DESCRIPTION_MAX_LENGTH

  return [
    ...unless(
      skill.name === skill.folder && SKILL_NAME.test(skill.name),
      `${label} must be named ${skill.folder}, in lowercase words and hyphens`,
    ),
    ...unless(described, `${label} needs a description of 1 to ${String(SKILL_DESCRIPTION_MAX_LENGTH)} characters`),
    ...unless(lines <= SKILL_MAX_LINES, `${label} has ${String(lines)} lines, more than ${String(SKILL_MAX_LINES)}`),
    ...unless(
      skill.sections.join("|") === SKILL_SECTIONS.join("|"),
      `${label} must have the sections ${SKILL_SECTIONS.join(", ")}, in that order`,
    ),
  ]
}

const referenceProblems = (skill: OwnSkill, repository: SkillRepository): string[] => {
  const checked = ["Read first", "Done when", "Enforced by"].flatMap((title) => listedCode(sectionOf(skill, title)))
  const enforced = listedCode(sectionOf(skill, "Enforced by"))

  return [
    ...unless(enforced.length > 0, `${AGENTS_SKILLS}/${skill.folder}/${SKILL_FILE} names nothing under Enforced by`),
    ...[...new Set(checked)].flatMap((code) => repository.codeProblems(code, `${AGENTS_SKILLS}/${skill.folder}/${SKILL_FILE}`)),
  ]
}

const rendersSkill = (repository: SkillRepository, page: string, name: string): boolean =>
  repository.read(page).includes(`<SkillFile name="${name}" />`)

const pageProblems = (skill: OwnSkill, repository: SkillRepository): string[] => {
  const docsLink = `${SKILL_DOCS_PATH}/${skill.folder}`
  const readFirst = listedCode(sectionOf(skill, "Read first")).filter(
    (path) => path.startsWith("content/docs/") && !path.startsWith(AGENTS_DOCS),
  )
  const pages = repository.locales.map((locale) => skillPage(skill.folder, locale))

  return [
    ...pages
      .filter((page) => !rendersSkill(repository, page, skill.folder))
      .map((page) => `${page} must exist and render <SkillFile name="${skill.folder}" />`),
    ...unless(
      sectionOf(skill, "Docs").includes(docsLink),
      `${AGENTS_SKILLS}/${skill.folder}/${SKILL_FILE} must link ${docsLink} under Docs`,
    ),
    ...readFirst
      .filter((page) => !repository.read(page).includes(`(${docsLink})`))
      .map((page) => `${page} must link back to ${docsLink}, the skill that reads it first`),
  ]
}

const placementProblems = (skill: OwnSkill, repository: SkillRepository): string[] => [
  ...unless(
    repository.linkOf(skill.folder) === linkTarget(skill.folder),
    `${CLAUDE_SKILLS}/${skill.folder} must be a link to ${linkTarget(skill.folder)}, so Claude Code finds the skill`,
  ),
  ...unless(!repository.locked.has(skill.folder), `${skill.folder} is also the name of a vendor skill in skills-lock.json`),
  ...unless(repository.agents.includes(`\`${skill.folder}\``), `AGENTS.md must name the skill \`${skill.folder}\` in its task list`),
]

export const ownSkillProblems = (skills: readonly OwnSkill[], repository: SkillRepository): string[] => {
  const names = new Set(skills.map(({ folder }) => folder))

  return [
    ...skills.flatMap((skill) => [
      ...formatProblems(skill),
      ...referenceProblems(skill, repository),
      ...pageProblems(skill, repository),
      ...placementProblems(skill, repository),
    ]),
    ...repository.pages
      .filter((page) => page !== INDEX_PAGE && !names.has(page))
      .map((page) => `${SKILL_DOCS_DIRECTORY}/${page} documents a skill that ${AGENTS_SKILLS} does not hold`),
  ]
}

const readLink = (path: string): string => (existsSync(path) && lstatSync(path).isSymbolicLink() ? readlinkSync(path) : "")

export const skillPages = (root: string): string[] => {
  const directory = join(root, SKILL_DOCS_DIRECTORY)
  const suffix = `.${DEFAULT_LOCALE}.mdx`

  if (!existsSync(directory)) {
    return []
  }

  return readdirSync(directory)
    .filter((file) => file.endsWith(suffix))
    .map((file) => file.slice(0, -suffix.length))
}

export const linkReader =
  (root: string) =>
  (name: string): string =>
    readLink(join(root, CLAUDE_SKILLS, name))

export const docsLocales = (root: string): string[] =>
  readdirSync(join(root, "content/docs")).flatMap((file) => DOCS_META.exec(file)?.groups?.["locale"] ?? [])
