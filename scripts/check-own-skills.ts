import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { existsSync, globSync, lstatSync, readFileSync, readdirSync, readlinkSync, statSync } from "node:fs"
import { join } from "node:path"
import * as zod from "zod"

import {
  AGENTS_FILE,
  REQUIRED_SKILL_SECTIONS,
  SKILL_DESCRIPTION_MAX_LENGTH,
  SKILL_DOCS_PATH,
  SKILL_MAX_LINES,
  SKILL_SECTIONS,
} from "~/src/data/agent-files"

import { AGENTS_SKILLS, CLAUDE_SKILLS, linkTarget } from "~/scripts/sync-skills"

export const SKILL_FILE = "SKILL.md"
export const SKILL_REFERENCES = "references"
export const SKILL_DOCS_DIRECTORY = `content${SKILL_DOCS_PATH}`

const INDEX_PAGE = "index"
const DOCS_DIRECTORY = "content/docs/"
const AGENTS_DOCS = "content/docs/agents/"
const SKILL_NAME = /^[a-z\d]+(?:-[a-z\d]+)*$/u
const SECTION = /^## (?<title>.+)$/gmu
const LISTED_CODE = /^- `(?<code>[^`]+)`/gmu
const INLINE_CODE = /`(?<code>[^`\n]+)`/gu
const LINT_RULE = /^[a-z-]+\/[a-z-]+$/u
const SKILL_NAMES = /\bskills? (?<names>`[\w-]+`(?:(?:, | and )`[\w-]+`)*)/gu
const SKILL_NAME_CODE = /`(?<name>[\w-]+)`/gu
const NAMED_CHECK = /the `(?<name>[^`]+)` check\b/gu
const WORKFLOW_JOB = /^ {4}name: (?<name>.+)$/gmu
const LINT_CONFIGS = ["vite.config.ts", "src/data/sonar.ts"]
const WORKFLOWS = ".github/workflows/*.yml"

const skillFrontmatterSchema = zod.object({ description: zod.string().default(""), name: zod.string().default("") })

export interface SkillReference {
  readonly isFile: boolean
  readonly name: string
  readonly source: string
}

export interface OwnSkill {
  readonly body: string
  readonly description: string
  readonly folder: string
  readonly name: string
  readonly references: readonly SkillReference[]
  readonly sections: readonly string[]
  readonly source: string
}

export interface SkillRepository {
  readonly agentsFile: string
  readonly checkNames: ReadonlySet<string>
  readonly isPath: (path: string) => boolean
  readonly lintConfig: string
  readonly linkOf: (name: string) => string
  readonly locales: readonly string[]
  readonly locked: ReadonlySet<string>
  readonly pages: readonly string[]
  readonly read: (path: string) => string
}

export const parseSkill = (folder: string, source: string, references: readonly SkillReference[] = []): OwnSkill => {
  const { content, data } = frontmatter(source)
  const { description, name } = skillFrontmatterSchema.parse(data)

  return {
    body: content,
    description,
    folder,
    name,
    references,
    sections: [...content.matchAll(SECTION)].map(({ groups }) => groups?.["title"] ?? ""),
    source,
  }
}

export const sectionOf = ({ body }: Pick<OwnSkill, "body">, title: string): string => {
  const [, after = ""] = body.split(`\n## ${title}\n`)
  const [section = ""] = after.split("\n## ")

  return section
}

const listedCode = (section: string): string[] => [...section.matchAll(LISTED_CODE)].map(({ groups }) => groups?.["code"] ?? "")

const inlineCode = (source: string): string[] => [...new Set([...source.matchAll(INLINE_CODE)].map(({ groups }) => groups?.["code"] ?? ""))]

const unless = (passes: boolean, problem: string): string[] => (passes ? [] : [problem])

const fileOf = (skill: OwnSkill): string => `${AGENTS_SKILLS}/${skill.folder}/${SKILL_FILE}`

const isOrdered = (sections: readonly string[]): boolean => {
  const known: readonly string[] = SKILL_SECTIONS
  const positions = sections.map((title) => known.indexOf(title))

  return positions.every(
    (position, index) => known.includes(sections[index] ?? "") && positions.slice(0, index).every((before) => before < position),
  )
}

const formatProblems = (skill: OwnSkill): string[] => {
  const file = fileOf(skill)
  const lines = skill.source.trimEnd().split("\n").length
  const required: readonly string[] = REQUIRED_SKILL_SECTIONS

  return [
    ...unless(
      skill.name === skill.folder && SKILL_NAME.test(skill.name),
      `${file} must be named ${skill.folder}, in lowercase words and hyphens`,
    ),
    ...unless(
      skill.description.length > 0 && skill.description.length <= SKILL_DESCRIPTION_MAX_LENGTH,
      `${file} needs a description of 1 to ${String(SKILL_DESCRIPTION_MAX_LENGTH)} characters`,
    ),
    ...unless(lines <= SKILL_MAX_LINES, `${file} has ${String(lines)} lines, more than ${String(SKILL_MAX_LINES)}`),
    ...unless(
      required.every((title) => skill.sections.includes(title)) && isOrdered(skill.sections),
      `${file} must have the sections ${required.join(", ")}, and only the sections ${SKILL_SECTIONS.join(", ")}, in that order`,
    ),
    ...unless(listedCode(sectionOf(skill, "Done when")).length > 0, `${file} names no command or file under Done when`),
  ]
}

const referenceProblems = (skill: OwnSkill): string[] => {
  const folder = `${AGENTS_SKILLS}/${skill.folder}`
  const linked = inlineCode(skill.body).filter((code) => code.startsWith(`${SKILL_REFERENCES}/`))
  const held = new Set(skill.references.map(({ name }) => `${SKILL_REFERENCES}/${name}`))

  return [
    ...linked.filter((path) => !held.has(path)).map((path) => `${folder}/${SKILL_FILE} links ${path}, which the skill does not hold`),
    ...skill.references
      .filter(({ isFile, name }) => !isFile || !linked.includes(`${SKILL_REFERENCES}/${name}`))
      .map(({ name }) => `${folder}/${SKILL_REFERENCES}/${name} must be a file that ${SKILL_FILE} links, one folder deep`),
  ]
}

interface SkillText {
  readonly label: string
  readonly text: string
}

const referenceText = (skill: OwnSkill, { name, source }: SkillReference): SkillText => ({
  label: `${AGENTS_SKILLS}/${skill.folder}/${SKILL_REFERENCES}/${name}`,
  text: source,
})

const textsOf = (skill: OwnSkill): SkillText[] => [
  { label: fileOf(skill), text: skill.body },
  ...skill.references.map((reference) => referenceText(skill, reference)),
]

const lintRuleProblems = ({ label, text }: SkillText, repository: SkillRepository): string[] =>
  inlineCode(text)
    .filter((code) => LINT_RULE.test(code) && !repository.isPath(code) && !repository.lintConfig.includes(`"${code}"`))
    .map((rule) => `${label} names the lint rule ${rule}, which the lint configuration does not have`)

const checkNameProblems = ({ label, text }: SkillText, repository: SkillRepository): string[] =>
  [...text.matchAll(NAMED_CHECK)]
    .map(({ groups }) => groups?.["name"] ?? "")
    .filter((name) => !repository.checkNames.has(name))
    .map((name) => `${label} names the ${name} check, which no workflow runs`)

export const namedSkills = (source: string): string[] =>
  [...source.matchAll(SKILL_NAMES)].flatMap(({ groups }) =>
    [...(groups?.["names"] ?? "").matchAll(SKILL_NAME_CODE)].map((match) => match.groups?.["name"] ?? ""),
  )

const skillNameProblems = ({ label, text }: SkillText, known: ReadonlySet<string>): string[] =>
  [...new Set(namedSkills(text))].filter((name) => !known.has(name)).map((name) => `${label} names the skill ${name}, which no skill has`)

const nameProblems = (skill: OwnSkill, repository: SkillRepository, known: ReadonlySet<string>): string[] => {
  const texts = textsOf(skill)

  return [
    ...texts.flatMap((text) => lintRuleProblems(text, repository)),
    ...texts.flatMap((text) => checkNameProblems(text, repository)),
    ...texts.flatMap((text) => skillNameProblems(text, known)),
  ]
}

const pageProblems = (skill: OwnSkill, repository: SkillRepository): string[] => {
  const docsLink = `(${SKILL_DOCS_PATH}/${skill.folder})`
  const readFirst = listedCode(sectionOf(skill, "Read first")).filter(
    (path) => path.startsWith(DOCS_DIRECTORY) && !path.startsWith(AGENTS_DOCS),
  )

  return [
    ...repository.locales
      .map((locale) => `${SKILL_DOCS_DIRECTORY}/${skill.folder}.${locale}.mdx`)
      .filter((page) => !repository.read(page).includes(`<SkillFile name="${skill.folder}" />`))
      .map((page) => `${page} must exist and render <SkillFile name="${skill.folder}" />`),
    ...readFirst
      .filter((page) => !repository.read(page).includes(docsLink))
      .map((page) => `${page} must link back to ${SKILL_DOCS_PATH}/${skill.folder}, the skill that reads it first`),
  ]
}

const placementProblems = (skill: OwnSkill, repository: SkillRepository): string[] => [
  ...unless(
    repository.linkOf(skill.folder) === linkTarget(skill.folder),
    `${CLAUDE_SKILLS}/${skill.folder} must be a link to ${linkTarget(skill.folder)}, so Claude Code finds the skill`,
  ),
  ...unless(!repository.locked.has(skill.folder), `${skill.folder} is also the name of a vendor skill in skills-lock.json`),
  ...unless(repository.agentsFile.includes(`\`${skill.folder}\``), `${AGENTS_FILE} must name the skill ${skill.folder} in its task index`),
]

export const ownSkillProblems = (skills: readonly OwnSkill[], repository: SkillRepository): string[] => {
  const names = new Set(skills.map(({ folder }) => folder))
  const known = new Set([...repository.locked, ...names])

  return [
    ...skills.flatMap((skill) => [
      ...formatProblems(skill),
      ...referenceProblems(skill),
      ...nameProblems(skill, repository, known),
      ...pageProblems(skill, repository),
      ...placementProblems(skill, repository),
    ]),
    ...repository.pages
      .filter((page) => page !== INDEX_PAGE && !names.has(page))
      .map((page) => `${SKILL_DOCS_DIRECTORY}/${page} documents a skill that ${AGENTS_SKILLS} does not hold`),
  ]
}

const readReference = (directory: string, name: string): SkillReference => {
  const isFile = statSync(join(directory, name)).isFile()

  return { isFile, name, source: isFile ? readFileSync(join(directory, name), "utf8") : "" }
}

export const readOwnSkills = (root: string, own: readonly string[]): OwnSkill[] =>
  own
    .toSorted((left, right) => left.localeCompare(right))
    .map((folder) => {
      const references = join(root, AGENTS_SKILLS, folder, SKILL_REFERENCES)
      const held = existsSync(references) ? readdirSync(references).map((name) => readReference(references, name)) : []

      return parseSkill(folder, readFileSync(join(root, AGENTS_SKILLS, folder, SKILL_FILE), "utf8"), held)
    })

const readIfPresent = (root: string, path: string): string => (existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : "")

const readLink = (path: string): string => (existsSync(path) && lstatSync(path).isSymbolicLink() ? readlinkSync(path) : "")

const skillPages = (docs: string, suffix: string): string[] => {
  if (!existsSync(docs)) {
    return []
  }

  return readdirSync(docs)
    .filter((file) => file.endsWith(suffix))
    .map((file) => file.slice(0, -suffix.length))
}

export const skillRepository = ({
  locales,
  locked,
  root,
}: {
  locales: readonly string[]
  locked: ReadonlySet<string>
  root: string
}): SkillRepository => {
  const suffix = `.${locales[0] ?? ""}.mdx`
  const docs = join(root, SKILL_DOCS_DIRECTORY)

  return {
    agentsFile: readIfPresent(root, AGENTS_FILE),
    checkNames: new Set(
      globSync(WORKFLOWS, { cwd: root }).flatMap((path) =>
        [...readFileSync(join(root, path), "utf8").matchAll(WORKFLOW_JOB)].map(({ groups }) => groups?.["name"] ?? ""),
      ),
    ),
    isPath: (path) => existsSync(join(root, path)),
    linkOf: (name) => readLink(join(root, CLAUDE_SKILLS, name)),
    lintConfig: LINT_CONFIGS.map((path) => readIfPresent(root, path)).join("\n"),
    locales,
    locked,
    pages: skillPages(docs, suffix),
    read: (path) => readIfPresent(root, path),
  }
}
