import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { existsSync, globSync, lstatSync, readFileSync, readdirSync, readlinkSync, statSync } from "node:fs"
import { join, posix } from "node:path"
import process from "node:process"
import { isDeepStrictEqual } from "node:util"
import * as zod from "zod"

import { FAILURE_EXIT_CODE, runProgram } from "~/src/platform/executables"
import { namedSkills } from "~/src/platform/toolchain/skill-names"
import { AGENTS_SKILLS, CLAUDE_SKILLS, SKILL_FILE, SKILL_REFERENCES, linkTarget } from "~/src/platform/toolchain/skills"
import { ownSkills, readSkillsLock } from "~/src/platform/toolchain/skills-lock"

import { DOCS_DIRECTORY } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import {
  AGENTS_FILE,
  REQUIRED_SKILL_SECTIONS,
  SKILL_DESCRIPTION_MAX_LENGTH,
  SKILL_DOCS_PATH,
  SKILL_MAX_LINES,
  SKILL_SECTION,
  SKILL_SECTIONS,
} from "~/src/modules/_core/constants/agent-files"

export const SKILL_DOCS_DIRECTORY = posix.join(posix.dirname(DOCS_DIRECTORY), SKILL_DOCS_PATH)

export const PASSED = `✅ Every skill in ${AGENTS_SKILLS} keeps its shape, its references, its link, its docs pages and its entry in ${AGENTS_FILE}.`

const INDEX_PAGE = "index"
const AGENTS_DOCS = posix.dirname(SKILL_DOCS_DIRECTORY)
const SKILL_NAME = /^[a-z\d]+(?:-[a-z\d]+)*$/u
const SECTION = /^## (?<title>.+)$/gmu
const LISTED_CODE = /^- `(?<code>[^`]+)`/gmu
const INLINE_CODE = /`(?<code>[^`\n]+)`/gu
const LINT_RULE = /^[a-z-]+\/[a-z-]+$/u
const NAMED_CHECK = /the `(?<name>[^`]+)` check\b/gu
const WORKFLOW_JOB = /^ {4}name: (?<name>.+)$/gmu
const LINT_CONFIGS = ["vite.config.ts", "src/platform/lint/sonar.ts"]
const WORKFLOWS = ".github/workflows/*.yml"

const skillFrontmatterSchema = zod.object({
  description: zod.string().default(""),
  "disable-model-invocation": zod.boolean().default(false),
  name: zod.string().default(""),
})
const titleSchema = zod.object({ title: zod.string() })
const codeSchema = zod.object({ code: zod.string() })
const nameSchema = zod.object({ name: zod.string() })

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
  readonly personOnly: boolean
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

interface SkillText {
  readonly label: string
  readonly text: string
}

export const parseSkill = ({
  folder,
  references,
  source,
}: {
  readonly folder: string
  readonly references: readonly SkillReference[]
  readonly source: string
}): OwnSkill => {
  const { content, data } = frontmatter(source)
  const { description, "disable-model-invocation": personOnly, name } = skillFrontmatterSchema.parse(data)

  return {
    body: content,
    description,
    folder,
    name,
    personOnly,
    references,
    sections: [...content.matchAll(SECTION)].map(({ groups }) => titleSchema.parse(groups).title),
    source,
  }
}

export const sectionOf = ({ skill, title }: { readonly skill: Pick<OwnSkill, "body">; readonly title: string }): string => {
  const [, after = ""] = skill.body.split(`\n## ${title}\n`)
  const [section = ""] = after.split("\n## ")

  return section
}

const listedCode = (section: string): string[] => [...section.matchAll(LISTED_CODE)].map(({ groups }) => codeSchema.parse(groups).code)

const inlineCode = (source: string): string[] => [
  ...new Set([...source.matchAll(INLINE_CODE)].map(({ groups }) => codeSchema.parse(groups).code)),
]

const unless = ({ passes, problem }: { readonly passes: boolean; readonly problem: string }): string[] => (passes ? [] : [problem])

const fileOf = (skill: OwnSkill): string => `${AGENTS_SKILLS}/${skill.folder}/${SKILL_FILE}`

const isOrdered = (sections: readonly string[]): boolean => {
  const present = new Set(sections)

  return isDeepStrictEqual(
    SKILL_SECTIONS.filter((title) => present.has(title)),
    sections,
  )
}

const formatProblems = (skill: OwnSkill): string[] => {
  const file = fileOf(skill)
  const lines = skill.source.trimEnd().split("\n").length

  return [
    ...unless({
      passes: skill.name === skill.folder && SKILL_NAME.test(skill.name),
      problem: `${file} must be named ${skill.folder}, in lowercase words and hyphens`,
    }),
    ...unless({
      passes: skill.description.length > 0 && skill.description.length <= SKILL_DESCRIPTION_MAX_LENGTH,
      problem: `${file} needs a description of 1 to ${String(SKILL_DESCRIPTION_MAX_LENGTH)} characters`,
    }),
    ...unless({ passes: lines <= SKILL_MAX_LINES, problem: `${file} has ${String(lines)} lines, more than ${String(SKILL_MAX_LINES)}` }),
    ...unless({
      passes: new Set(REQUIRED_SKILL_SECTIONS).isSubsetOf(new Set(skill.sections)) && isOrdered(skill.sections),
      problem: `${file} must have the sections ${REQUIRED_SKILL_SECTIONS.join(", ")}, and only the sections ${SKILL_SECTIONS.join(", ")}, in that order`,
    }),
    ...unless({
      passes: listedCode(sectionOf({ skill, title: SKILL_SECTION.DONE_WHEN })).length > 0,
      problem: `${file} names no command or file under ${SKILL_SECTION.DONE_WHEN}`,
    }),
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

const textsOf = (skill: OwnSkill): SkillText[] => [
  { label: fileOf(skill), text: skill.body },
  ...skill.references.map(({ name, source }) => ({ label: `${AGENTS_SKILLS}/${skill.folder}/${SKILL_REFERENCES}/${name}`, text: source })),
]

const lintRuleProblems = ({ repository, text }: { readonly repository: SkillRepository; readonly text: SkillText }): string[] =>
  inlineCode(text.text)
    .filter((code) => LINT_RULE.test(code) && !repository.isPath(code) && !repository.lintConfig.includes(`"${code}"`))
    .map((rule) => `${text.label} names the lint rule ${rule}, which the lint configuration does not have`)

const checkNameProblems = ({ repository, text }: { readonly repository: SkillRepository; readonly text: SkillText }): string[] =>
  [...text.text.matchAll(NAMED_CHECK)]
    .map(({ groups }) => nameSchema.parse(groups).name)
    .filter((name) => !repository.checkNames.has(name))
    .map((name) => `${text.label} names the ${name} check, which no workflow runs`)

const skillNameProblems = ({ known, text }: { readonly known: ReadonlySet<string>; readonly text: SkillText }): string[] =>
  [...new Set(namedSkills(text.text))]
    .filter((name) => !known.has(name))
    .map((name) => `${text.label} names the skill ${name}, which neither the lock nor ${AGENTS_SKILLS} holds`)

const nameProblems = ({
  known,
  repository,
  skill,
}: {
  readonly known: ReadonlySet<string>
  readonly repository: SkillRepository
  readonly skill: OwnSkill
}): string[] => {
  const texts = textsOf(skill)

  return [
    ...texts.flatMap((text) => lintRuleProblems({ repository, text })),
    ...texts.flatMap((text) => checkNameProblems({ repository, text })),
    ...texts.flatMap((text) => skillNameProblems({ known, text })),
  ]
}

const mentions = ({
  page,
  repository,
  text,
}: {
  readonly page: string
  readonly repository: SkillRepository
  readonly text: string
}): boolean => repository.read(page).includes(text)

const pageProblems = ({ repository, skill }: { readonly repository: SkillRepository; readonly skill: OwnSkill }): string[] => {
  const docsLink = `(${SKILL_DOCS_PATH}/${skill.folder})`
  const skillFile = `<SkillFile name="${skill.folder}" />`
  const readFirst = listedCode(sectionOf({ skill, title: SKILL_SECTION.READ_FIRST })).filter(
    (path) => path.startsWith(`${DOCS_DIRECTORY}/`) && !path.startsWith(`${AGENTS_DOCS}/`),
  )

  return [
    ...repository.locales
      .map((locale) => `${SKILL_DOCS_DIRECTORY}/${skill.folder}.${locale}.mdx`)
      .filter((page) => !mentions({ page, repository, text: skillFile }))
      .map((page) => `${page} must exist and render ${skillFile}`),
    ...readFirst
      .filter((page) => !mentions({ page, repository, text: docsLink }))
      .map((page) => `${page} must link back to ${SKILL_DOCS_PATH}/${skill.folder}, the skill that reads it first`),
  ]
}

const placementProblems = ({ repository, skill }: { readonly repository: SkillRepository; readonly skill: OwnSkill }): string[] => [
  ...unless({
    passes: repository.linkOf(skill.folder) === linkTarget(skill.folder),
    problem: `${CLAUDE_SKILLS}/${skill.folder} must be a link to ${linkTarget(skill.folder)}, so Claude Code finds the skill`,
  }),
  ...unless({
    passes: skill.personOnly || repository.agentsFile.includes(`\`${skill.folder}\``),
    problem: `${AGENTS_FILE} must name the skill ${skill.folder} in its task index, since an agent may start it`,
  }),
]

export const ownSkillProblems = ({
  repository,
  skills,
}: {
  readonly repository: SkillRepository
  readonly skills: readonly OwnSkill[]
}): string[] => {
  const names = new Set(skills.map(({ folder }) => folder))
  const known = new Set([...repository.locked, ...names])

  return [
    ...skills.flatMap((skill) => [
      ...formatProblems(skill),
      ...referenceProblems(skill),
      ...nameProblems({ known, repository, skill }),
      ...pageProblems({ repository, skill }),
      ...placementProblems({ repository, skill }),
    ]),
    ...repository.pages
      .filter((page) => page !== INDEX_PAGE && !names.has(page))
      .map((page) => `${SKILL_DOCS_DIRECTORY}/${page} documents a skill that ${AGENTS_SKILLS} does not hold`),
  ]
}

const readReference = ({ directory, name }: { readonly directory: string; readonly name: string }): SkillReference => {
  const isFile = statSync(join(directory, name)).isFile()

  return { isFile, name, source: isFile ? readFileSync(join(directory, name), "utf8") : "" }
}

export const readOwnSkills = ({ own, root }: { readonly own: readonly string[]; readonly root: string }): OwnSkill[] =>
  own
    .toSorted((left, right) => left.localeCompare(right))
    .map((folder) => {
      const directory = join(root, AGENTS_SKILLS, folder, SKILL_REFERENCES)
      const references = existsSync(directory) ? readdirSync(directory).map((name) => readReference({ directory, name })) : []

      return parseSkill({ folder, references, source: readFileSync(join(root, AGENTS_SKILLS, folder, SKILL_FILE), "utf8") })
    })

const readIfPresent = ({ path, root }: { readonly path: string; readonly root: string }): string =>
  existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : ""

const readLink = (path: string): string => (existsSync(path) && lstatSync(path).isSymbolicLink() ? readlinkSync(path) : "")

const skillPages = (docs: string): string[] => {
  const suffix = `.${I18N.DEFAULT_LOCALE}.mdx`

  if (!existsSync(docs)) {
    return []
  }

  return readdirSync(docs)
    .filter((file) => file.endsWith(suffix))
    .map((file) => file.slice(0, -suffix.length))
}

const workflowJobs = (root: string): string[] =>
  globSync(WORKFLOWS, { cwd: root }).flatMap((path) =>
    [...readFileSync(join(root, path), "utf8").matchAll(WORKFLOW_JOB)].map(({ groups }) => nameSchema.parse(groups).name),
  )

export const skillRepository = (root: string): SkillRepository => ({
  agentsFile: readIfPresent({ path: AGENTS_FILE, root }),
  checkNames: new Set(workflowJobs(root)),
  isPath: (path) => existsSync(join(root, path)),
  linkOf: (name) => readLink(join(root, CLAUDE_SKILLS, name)),
  lintConfig: LINT_CONFIGS.map((path) => readIfPresent({ path, root })).join("\n"),
  locales: I18N.SUPPORTED_LOCALES,
  locked: new Set(Object.keys(readSkillsLock(root))),
  pages: skillPages(join(root, SKILL_DOCS_DIRECTORY)),
  read: (path) => readIfPresent({ path, root }),
})

export const checkOwnSkills = (root = process.cwd()): void => {
  const problems = ownSkillProblems({ repository: skillRepository(root), skills: readOwnSkills({ own: ownSkills(root), root }) })

  if (problems.length > 0) {
    console.error(`✗ The repository's own skills drifted:\n  ${problems.join("\n  ")}`)
    process.exitCode = FAILURE_EXIT_CODE
  } else {
    console.log(PASSED)
  }
}

await runProgram({ main: checkOwnSkills, meta: import.meta })
