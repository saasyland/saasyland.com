import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { existsSync, globSync, lstatSync, readFileSync, readdirSync, readlinkSync, statSync } from "node:fs"
import { join, posix } from "node:path"
import process from "node:process"
import { isDeepStrictEqual } from "node:util"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"
import { CHECKS } from "~/src/modules/_core/constants/checks"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Checks } from "~/src/modules/_core/types/checks"
import { checksZodSchemas } from "~/src/modules/_core/zod/checks"

import { namedSkills } from "~/src/lib/dependencies/skill-names"
import { linkTarget } from "~/src/lib/dependencies/skills"
import { ownSkills, readSkillsLock } from "~/src/lib/dependencies/skills-lock"
import { runProgram } from "~/src/lib/programs/executables"
import { reportProblems } from "~/src/lib/programs/report-problems"

const INDEX_PAGE = "index"
const AGENTS_DOCS = posix.dirname(CHECKS.SKILL_DOCS_DIRECTORY)
const SKILL_NAME = /^[a-z\d]+(?:-[a-z\d]+)*$/u
const SECTION = /^## (?<title>.+)$/gmu
const LISTED_CODE = /^- `(?<code>[^`]+)`/gmu
const INLINE_CODE = /`(?<code>[^`\n]+)`/gu
const LINT_RULE = /^[a-z-]+\/[a-z-]+$/u
const NAMED_CHECK = /the `(?<name>[^`]+)` check\b/gu
const WORKFLOW_JOB = /^ {4}name: (?<name>.+)$/gmu
const LINT_CONFIGS = ["vite.config.ts", "src/integrations/sonarqube/sonarqube.constants.ts"]
const WORKFLOWS = ".github/workflows/*.yml"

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
  readonly references: readonly Checks["skillReference"][]
  readonly source: string
}): Checks["ownSkill"] => {
  const { content, data } = frontmatter(source)
  const { description, "disable-model-invocation": personOnly, name } = checksZodSchemas.checkOwnSkillsSkillFrontmatter.parse(data)

  return {
    body: content,
    description,
    folder,
    name,
    personOnly,
    references,
    sections: [...content.matchAll(SECTION)].map(({ groups }) => checksZodSchemas.title.parse(groups).title),
    source,
  }
}

export const sectionOf = ({ skill, title }: { readonly skill: Pick<Checks["ownSkill"], "body">; readonly title: string }): string => {
  const [, after = ""] = skill.body.split(`\n## ${title}\n`)
  const [section = ""] = after.split("\n## ")

  return section
}

const listedCode = (section: string): string[] =>
  [...section.matchAll(LISTED_CODE)].map(({ groups }) => checksZodSchemas.code.parse(groups).code)

const inlineCode = (source: string): string[] => [
  ...new Set([...source.matchAll(INLINE_CODE)].map(({ groups }) => checksZodSchemas.code.parse(groups).code)),
]

const unless = ({ passes, problem }: { readonly passes: boolean; readonly problem: string }): string[] => (passes ? [] : [problem])

const fileOf = (skill: Checks["ownSkill"]): string => `${AGENT_FILES.AGENTS.SKILLS}/${skill.folder}/${AGENT_FILES.SKILL.FILE}`

const isOrdered = (sections: readonly string[]): boolean => {
  const present = new Set(sections)

  return isDeepStrictEqual(
    AGENT_FILES.SKILL.SECTIONS.filter((title) => present.has(title)),
    sections,
  )
}

const formatProblems = (skill: Checks["ownSkill"]): string[] => {
  const file = fileOf(skill)
  const lines = skill.source.trimEnd().split("\n").length

  return [
    ...unless({
      passes: skill.name === skill.folder && SKILL_NAME.test(skill.name),
      problem: `${file} must be named ${skill.folder}, in lowercase words and hyphens`,
    }),
    ...unless({
      passes: Boolean(skill.description) && skill.description.length <= AGENT_FILES.SKILL.DESCRIPTION_MAX_LENGTH,
      problem: `${file} needs a description of 1 to ${AGENT_FILES.SKILL.DESCRIPTION_MAX_LENGTH} characters`,
    }),
    ...unless({
      passes: lines <= AGENT_FILES.SKILL.MAX_LINES,
      problem: `${file} has ${lines} lines, more than ${AGENT_FILES.SKILL.MAX_LINES}`,
    }),
    ...unless({
      passes: new Set(AGENT_FILES.SKILL.REQUIRED_SECTIONS).isSubsetOf(new Set(skill.sections)) && isOrdered(skill.sections),
      problem: `${file} must have the sections ${AGENT_FILES.SKILL.REQUIRED_SECTIONS.join(", ")}, and only the sections ${AGENT_FILES.SKILL.SECTIONS.join(", ")}, in that order`,
    }),
    ...unless({
      passes: listedCode(sectionOf({ skill, title: AGENT_FILES.SKILL.SECTION.DONE_WHEN })).some(Boolean),
      problem: `${file} names no command or file under ${AGENT_FILES.SKILL.SECTION.DONE_WHEN}`,
    }),
  ]
}

const referenceProblems = (skill: Checks["ownSkill"]): string[] => {
  const folder = `${AGENT_FILES.AGENTS.SKILLS}/${skill.folder}`
  const linked = inlineCode(skill.body).filter((code) => code.startsWith(`${SKILLS.REFERENCES}/`))
  const held = new Set(skill.references.map(({ name }) => `${SKILLS.REFERENCES}/${name}`))

  return [
    ...linked
      .filter((path) => !held.has(path))
      .map((path) => `${folder}/${AGENT_FILES.SKILL.FILE} links ${path}, which the skill does not hold`),
    ...skill.references
      .filter(({ isFile, name }) => !isFile || !linked.includes(`${SKILLS.REFERENCES}/${name}`))
      .map(({ name }) => `${folder}/${SKILLS.REFERENCES}/${name} must be a file that ${AGENT_FILES.SKILL.FILE} links, one folder deep`),
  ]
}

const textsOf = (skill: Checks["ownSkill"]): SkillText[] => [
  { label: fileOf(skill), text: skill.body },
  ...skill.references.map(({ name, source }) => ({
    label: `${AGENT_FILES.AGENTS.SKILLS}/${skill.folder}/${SKILLS.REFERENCES}/${name}`,
    text: source,
  })),
]

const lintRuleProblems = ({ repository, text }: { readonly repository: Checks["skillRepository"]; readonly text: SkillText }): string[] =>
  inlineCode(text.text)
    .filter((code) => LINT_RULE.test(code) && !repository.isPath(code) && !repository.lintConfig.includes(`"${code}"`))
    .map((rule) => `${text.label} names the lint rule ${rule}, which the lint configuration does not have`)

const checkNameProblems = ({ repository, text }: { readonly repository: Checks["skillRepository"]; readonly text: SkillText }): string[] =>
  [...text.text.matchAll(NAMED_CHECK)]
    .map(({ groups }) => checksZodSchemas.name.parse(groups).name)
    .filter((name) => !repository.checkNames.has(name))
    .map((name) => `${text.label} names the ${name} check, which no workflow runs`)

const skillNameProblems = ({ known, text }: { readonly known: ReadonlySet<string>; readonly text: SkillText }): string[] =>
  [...new Set(namedSkills(text.text))]
    .filter((name) => !known.has(name))
    .map((name) => `${text.label} names the skill ${name}, which neither the lock nor ${AGENT_FILES.AGENTS.SKILLS} holds`)

const nameProblems = ({
  known,
  repository,
  skill,
}: {
  readonly known: ReadonlySet<string>
  readonly repository: Checks["skillRepository"]
  readonly skill: Checks["ownSkill"]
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
  readonly repository: Checks["skillRepository"]
  readonly text: string
}): boolean => repository.read(page).includes(text)

const pageProblems = ({
  repository,
  skill,
}: {
  readonly repository: Checks["skillRepository"]
  readonly skill: Checks["ownSkill"]
}): string[] => {
  const docsLink = `(${AGENT_FILES.SKILL.DOCS_PATH}/${skill.folder})`
  const skillFile = `<SkillFile name="${skill.folder}" />`
  const readFirst = listedCode(sectionOf({ skill, title: AGENT_FILES.SKILL.SECTION.READ_FIRST })).filter(
    (path) => path.startsWith(`${FUMADOCS.DOCS.DIRECTORY}/`) && !path.startsWith(`${AGENTS_DOCS}/`),
  )

  return [
    ...repository.locales
      .map((locale) => `${CHECKS.SKILL_DOCS_DIRECTORY}/${skill.folder}.${locale}.mdx`)
      .filter((page) => !mentions({ page, repository, text: skillFile }))
      .map((page) => `${page} must exist and render ${skillFile}`),
    ...readFirst
      .filter((page) => !mentions({ page, repository, text: docsLink }))
      .map((page) => `${page} must link back to ${AGENT_FILES.SKILL.DOCS_PATH}/${skill.folder}, the skill that reads it first`),
  ]
}

const placementProblems = ({
  repository,
  skill,
}: {
  readonly repository: Checks["skillRepository"]
  readonly skill: Checks["ownSkill"]
}): string[] => [
  ...unless({
    passes: repository.linkOf(skill.folder) === linkTarget(skill.folder),
    problem: `${SKILLS.CLAUDE_DIRECTORY}/${skill.folder} must be a link to ${linkTarget(skill.folder)}, so Claude Code finds the skill`,
  }),
  ...unless({
    passes: skill.personOnly || repository.agentsFile.includes(`\`${skill.folder}\``),
    problem: `${AGENT_FILES.AGENTS.FILE} must name the skill ${skill.folder} in its task index, since an agent may start it`,
  }),
]

export const ownSkillProblems = ({
  repository,
  skills,
}: {
  readonly repository: Checks["skillRepository"]
  readonly skills: readonly Checks["ownSkill"][]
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
      .map((page) => `${CHECKS.SKILL_DOCS_DIRECTORY}/${page} documents a skill that ${AGENT_FILES.AGENTS.SKILLS} does not hold`),
  ]
}

const readReference = ({ directory, name }: { readonly directory: string; readonly name: string }): Checks["skillReference"] => {
  const isFile = statSync(join(directory, name)).isFile()

  return { isFile, name, source: isFile ? readFileSync(join(directory, name), "utf8") : "" }
}

export const readOwnSkills = ({ own, root }: { readonly own: readonly string[]; readonly root: string }): Checks["ownSkill"][] =>
  own
    .toSorted((left, right) => left.localeCompare(right))
    .map((folder) => {
      const directory = join(root, AGENT_FILES.AGENTS.SKILLS, folder, SKILLS.REFERENCES)
      const references = existsSync(directory) ? readdirSync(directory).map((name) => readReference({ directory, name })) : []

      return parseSkill({
        folder,
        references,
        source: readFileSync(join(root, AGENT_FILES.AGENTS.SKILLS, folder, AGENT_FILES.SKILL.FILE), "utf8"),
      })
    })

const readIfPresent = ({ path, root }: { readonly path: string; readonly root: string }): string =>
  existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : ""

const readLink = (path: string): string => (existsSync(path) && lstatSync(path).isSymbolicLink() ? readlinkSync(path) : "")

const skillPages = (docs: string): string[] => {
  const suffix = `.${I18N.DEFAULT_LOCALE}.mdx`

  if (existsSync(docs)) {
    return readdirSync(docs)
      .filter((file) => file.endsWith(suffix))
      .map((file) => file.slice(0, -suffix.length))
  }

  return []
}

const workflowJobs = (root: string): string[] =>
  globSync(WORKFLOWS, { cwd: root }).flatMap((path) =>
    [...readFileSync(join(root, path), "utf8").matchAll(WORKFLOW_JOB)].map(({ groups }) => checksZodSchemas.name.parse(groups).name),
  )

export const skillRepository = (root: string): Checks["skillRepository"] => ({
  agentsFile: readIfPresent({ path: AGENT_FILES.AGENTS.FILE, root }),
  checkNames: new Set(workflowJobs(root)),
  isPath: (path) => existsSync(join(root, path)),
  linkOf: (name) => readLink(join(root, SKILLS.CLAUDE_DIRECTORY, name)),
  lintConfig: LINT_CONFIGS.map((path) => readIfPresent({ path, root })).join("\n"),
  locales: I18N.SUPPORTED_LOCALES,
  locked: new Set(Object.keys(readSkillsLock(root))),
  pages: skillPages(join(root, CHECKS.SKILL_DOCS_DIRECTORY)),
  read: (path) => readIfPresent({ path, root }),
})

export const checkOwnSkills = (root = process.cwd()): void => {
  const skills = readOwnSkills({ own: ownSkills(root), root })

  reportProblems({
    passed: CHECKS.PASSED.OWN_SKILLS,
    problems: ownSkillProblems({ repository: skillRepository(root), skills }),
    title: "✗ The repository's own skills drifted:",
  })
}

runProgram({ main: checkOwnSkills, meta: import.meta })
