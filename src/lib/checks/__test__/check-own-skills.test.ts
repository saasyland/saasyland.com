import { mkdirSync, symlinkSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"
import { CHECKS } from "~/src/modules/_core/constants/checks"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Checks } from "~/src/modules/_core/types/checks"

import { checkOwnSkills, ownSkillProblems, parseSkill, readOwnSkills, sectionOf, skillRepository } from "~/src/lib/checks/check-own-skills"
import { linkTarget } from "~/src/lib/dependencies/skills"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"

import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

const NAME = "fix-bug"
const VENDOR = "resend"
const LOCALES = [I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.DE_DE] as const
const READ_FIRST_PAGE = `${FUMADOCS.DOCS.DIRECTORY}/guides/local-debugging.${I18N.DEFAULT_LOCALE}.mdx`
const REFERENCE = "tests.md"
const LINT_RULE = "eslint-js/no-restricted-syntax"
const CHECK = "Human review label"
const FILE = `${AGENT_FILES.AGENTS.SKILLS}/${NAME}/${AGENT_FILES.SKILL.FILE}`
const DESCRIPTION = "Fixes a bug at its cause. Use when something is broken."
const SKILL_FILE_TAG = `<SkillFile name="${NAME}" />`
const REFERENCES: readonly Checks["skillReference"][] = [{ isFile: true, name: REFERENCE, source: "# Tests\n" }]

const skillSource = (body: string): string =>
  `---\nname: ${NAME}\ndescription: ${DESCRIPTION}\n---\n\nThe task's explicit instructions take precedence over this skill.\n\n## ${AGENT_FILES.SKILL.SECTION.READ_FIRST}\n\n- \`${READ_FIRST_PAGE}\`\n\n## ${AGENT_FILES.SKILL.SECTION.STEPS}\n\n- [ ] Write a failing test, as \`${SKILLS.REFERENCES}/${REFERENCE}\` says.${body}\n\n## ${AGENT_FILES.SKILL.SECTION.DONE_WHEN}\n\n- \`bun run check\` exits 0.\n\n## ${AGENT_FILES.SKILL.SECTION.NOT_COVERED_BY_CHECKS}\n\n- Whether the cause is the real one.\n\n## ${AGENT_FILES.SKILL.SECTION.REFERENCES}\n\n- \`${SKILLS.REFERENCES}/${REFERENCE}\`\n`

const page = (locale: string): string => `${CHECKS.SKILL_DOCS_DIRECTORY}/${NAME}.${locale}.mdx`

const goodRepository = (files: Readonly<Record<string, string>>): Checks["skillRepository"] => {
  const read: Readonly<Record<string, string>> = {
    [page(I18N.SUPPORTED_LOCALE.DE_DE)]: SKILL_FILE_TAG,
    [page(I18N.SUPPORTED_LOCALE.EN_US)]: SKILL_FILE_TAG,
    [READ_FIRST_PAGE]: `See [the skill](${AGENT_FILES.SKILL.DOCS_PATH}/${NAME}).`,
    ...files,
  }

  return {
    agentsFile: `- Bug: skill \`${NAME}\`.`,
    checkNames: new Set([CHECK]),
    isPath: (path) => path === "src/lib",
    linkOf: (name) => linkTarget(name),
    lintConfig: `"${LINT_RULE}": "error"`,
    locales: LOCALES,
    locked: new Set([VENDOR]),
    pages: [NAME, "index"],
    read: (path) => read[path] ?? "",
  }
}

const skill = ({
  references,
  source,
}: {
  readonly references: readonly Checks["skillReference"][]
  readonly source: string
}): Checks["ownSkill"] => parseSkill({ folder: NAME, references, source })

const goodSkill = (): Checks["ownSkill"] => skill({ references: REFERENCES, source: skillSource("") })

const problemsOf = ({
  references,
  source,
}: {
  readonly references: readonly Checks["skillReference"][]
  readonly source: string
}): string[] => ownSkillProblems({ repository: goodRepository({}), skills: [skill({ references, source })] })

describe(parseSkill, () => {
  it("reads the frontmatter, the sections in order and a section's text", () => {
    const parsed = goodSkill()

    expect([parsed.name, parsed.description, parsed.sections]).toStrictEqual([NAME, DESCRIPTION, AGENT_FILES.SKILL.SECTIONS])
    expect(sectionOf({ skill: parsed, title: AGENT_FILES.SKILL.SECTION.DONE_WHEN })).toBe("\n- `bun run check` exits 0.\n")
    expect(sectionOf({ skill: parsed, title: "Missing" })).toBe("")
  })

  it("reads a skill without frontmatter as one with no name and no description, which an agent may start", () => {
    expect(skill({ references: [], source: `## ${AGENT_FILES.SKILL.SECTION.STEPS}\n` })).toMatchObject({
      description: "",
      name: "",
      personOnly: false,
    })
  })
})

describe(ownSkillProblems, () => {
  it("accepts a skill in shape, with its reference, link, pages, back-link and task index entry", () => {
    expect(ownSkillProblems({ repository: goodRepository({}), skills: [goodSkill()] })).toStrictEqual([])
  })

  it("accepts a skill that only a person starts without an entry in the task index", () => {
    const source = skillSource("").replace("\n---\n", "\ndisable-model-invocation: true\n---\n")

    expect(
      ownSkillProblems({ repository: { ...goodRepository({}), agentsFile: "" }, skills: [skill({ references: REFERENCES, source })] }),
    ).toStrictEqual([])
  })

  it("names a wrong name, a long description, too many lines, missing sections and an empty Done when", () => {
    const source = `---\nname: Fix_Bug\ndescription: ${"a".repeat(AGENT_FILES.SKILL.DESCRIPTION_MAX_LENGTH + 1)}\n---\n\n## ${AGENT_FILES.SKILL.SECTION.STEPS}\n${"- [ ] Step.\n".repeat(AGENT_FILES.SKILL.MAX_LINES)}`

    expect(problemsOf({ references: [], source })).toStrictEqual([
      `${FILE} must be named ${NAME}, in lowercase words and hyphens`,
      `${FILE} needs a description of 1 to ${AGENT_FILES.SKILL.DESCRIPTION_MAX_LENGTH} characters`,
      `${FILE} has ${source.trimEnd().split("\n").length} lines, more than ${AGENT_FILES.SKILL.MAX_LINES}`,
      `${FILE} must have the sections ${AGENT_FILES.SKILL.REQUIRED_SECTIONS.join(", ")}, and only the sections ${AGENT_FILES.SKILL.SECTIONS.join(", ")}, in that order`,
      `${FILE} names no command or file under ${AGENT_FILES.SKILL.SECTION.DONE_WHEN}`,
    ])
  })

  it("names sections out of order and a section the shape does not have", () => {
    const outOfOrder = `---\nname: ${NAME}\ndescription: ${DESCRIPTION}\n---\n\n## ${AGENT_FILES.SKILL.SECTION.DONE_WHEN}\n\n- \`bun run check\` exits 0.\n\n## ${AGENT_FILES.SKILL.SECTION.STEPS}\n\n## ${AGENT_FILES.SKILL.SECTION.NOT_COVERED_BY_CHECKS}\n`
    const extraSection = `---\nname: ${NAME}\ndescription: ${DESCRIPTION}\n---\n\n## ${AGENT_FILES.SKILL.SECTION.STEPS}\n\n## ${AGENT_FILES.SKILL.SECTION.DONE_WHEN}\n\n- \`bun run check\` exits 0.\n\n## ${AGENT_FILES.SKILL.SECTION.NOT_COVERED_BY_CHECKS}\n\n## Gotchas\n`
    const problem = `${FILE} must have the sections ${AGENT_FILES.SKILL.REQUIRED_SECTIONS.join(", ")}, and only the sections ${AGENT_FILES.SKILL.SECTIONS.join(", ")}, in that order`

    expect(problemsOf({ references: [], source: outOfOrder })).toStrictEqual([problem])
    expect(problemsOf({ references: [], source: extraSection })).toStrictEqual([problem])
  })

  it("names a linked reference the skill lacks, a reference it does not link, and a nested folder", () => {
    const references = [
      { isFile: true, name: "unlinked.md", source: "" },
      { isFile: false, name: "nested", source: "" },
    ]

    expect(problemsOf({ references, source: skillSource("") })).toStrictEqual([
      `${FILE} links ${SKILLS.REFERENCES}/${REFERENCE}, which the skill does not hold`,
      `${AGENT_FILES.AGENTS.SKILLS}/${NAME}/${SKILLS.REFERENCES}/unlinked.md must be a file that ${AGENT_FILES.SKILL.FILE} links, one folder deep`,
      `${AGENT_FILES.AGENTS.SKILLS}/${NAME}/${SKILLS.REFERENCES}/nested must be a file that ${AGENT_FILES.SKILL.FILE} links, one folder deep`,
    ])
  })

  it("names a skill that neither the lock nor the repository has, in the skill and its references", () => {
    const body = ` Read the vendor skill \`${VENDOR}\`, then the skills \`${NAME}\` and \`missing-skill\`.`
    const references = [{ isFile: true, name: REFERENCE, source: "Then read skill `retired-skill`." }]

    expect(problemsOf({ references, source: skillSource(body) })).toStrictEqual([
      `${FILE} names the skill missing-skill, which neither the lock nor ${AGENT_FILES.AGENTS.SKILLS} holds`,
      `${AGENT_FILES.AGENTS.SKILLS}/${NAME}/${SKILLS.REFERENCES}/${REFERENCE} names the skill retired-skill, which neither the lock nor ${AGENT_FILES.AGENTS.SKILLS} holds`,
    ])
  })

  it("names a lint rule the configuration lacks and a check no workflow runs, in the skill and its references", () => {
    const body = ` Keep \`${LINT_RULE}\` and \`src/lib\` passing, then wait for the \`${CHECK}\` check and the \`Missing job\` check.`
    const references = [{ isFile: true, name: REFERENCE, source: "Fix `react/no-rounded` first." }]

    expect(problemsOf({ references, source: skillSource(body) })).toStrictEqual([
      `${AGENT_FILES.AGENTS.SKILLS}/${NAME}/${SKILLS.REFERENCES}/${REFERENCE} names the lint rule react/no-rounded, which the lint configuration does not have`,
      `${FILE} names the Missing job check, which no workflow runs`,
    ])
  })

  it("names a missing docs page, a page without a back-link, a wrong link, a skill AGENTS.md leaves out and a page of no skill", () => {
    const repository = {
      ...goodRepository({ [page(I18N.SUPPORTED_LOCALE.DE_DE)]: "", [READ_FIRST_PAGE]: "" }),
      agentsFile: "",
      linkOf: () => "",
      pages: [NAME, "index", "retired-skill"],
    }

    expect(ownSkillProblems({ repository, skills: [goodSkill()] })).toStrictEqual([
      `${page(I18N.SUPPORTED_LOCALE.DE_DE)} must exist and render ${SKILL_FILE_TAG}`,
      `${READ_FIRST_PAGE} must link back to ${AGENT_FILES.SKILL.DOCS_PATH}/${NAME}, the skill that reads it first`,
      `${SKILLS.CLAUDE_DIRECTORY}/${NAME} must be a link to ${linkTarget(NAME)}, so Claude Code finds the skill`,
      `${AGENT_FILES.AGENTS.FILE} must name the skill ${NAME} in its task index, since an agent may start it`,
      `${CHECKS.SKILL_DOCS_DIRECTORY}/retired-skill documents a skill that ${AGENT_FILES.AGENTS.SKILLS} does not hold`,
    ])
  })
})

const skillFiles = (): Readonly<Record<string, string>> => ({
  ".github/workflows/human-review.yml": `jobs:\n  label:\n    name: ${CHECK}\n`,
  [AGENT_FILES.AGENTS.FILE]: `- Bug: skill \`${NAME}\`.`,
  [FILE]: skillSource(""),
  [`${AGENT_FILES.AGENTS.SKILLS}/${NAME}/${SKILLS.REFERENCES}/${REFERENCE}`]: "# Tests\n",
  [READ_FIRST_PAGE]: `See [the skill](${AGENT_FILES.SKILL.DOCS_PATH}/${NAME}).`,
  ...Object.fromEntries(I18N.SUPPORTED_LOCALES.map((locale) => [page(locale), SKILL_FILE_TAG])),
  "vite.config.ts": `"${LINT_RULE}": "error"`,
})

const linkSkill = (root: string): void => {
  mkdirSync(join(root, SKILLS.CLAUDE_DIRECTORY), { recursive: true })
  symlinkSync(linkTarget(NAME), join(root, SKILLS.CLAUDE_DIRECTORY, NAME))
}

describe("readOwnSkills and skillRepository", () => {
  it("reads own skills with their references and the repository's pages, links, lint rules and workflow jobs", () => {
    const root = createSkillsRepository({
      files: { ...skillFiles(), [`${AGENT_FILES.AGENTS.SKILLS}/${NAME}/${SKILLS.REFERENCES}/nested/steps.md`]: "# Steps\n" },
      skills: { [VENDOR]: { computedHash: "a1", skillPath: `skills/${VENDOR}/${AGENT_FILES.SKILL.FILE}`, source: "resend/resend-skills" } },
    })
    linkSkill(root)
    const repository = skillRepository(root)
    const [read] = readOwnSkills({ own: [NAME], root })

    expect(read?.references).toStrictEqual([
      { isFile: false, name: "nested", source: "" },
      { isFile: true, name: REFERENCE, source: "# Tests\n" },
    ])
    expect([
      repository.pages,
      [...repository.checkNames],
      repository.linkOf(NAME),
      repository.isPath(AGENT_FILES.AGENTS.FILE),
    ]).toStrictEqual([[NAME], [CHECK], linkTarget(NAME), true])
    expect([repository.read("missing.md"), repository.lintConfig.includes(LINT_RULE), repository.linkOf("missing")]).toStrictEqual([
      "",
      true,
      "",
    ])
    expect([repository.locales, [...repository.locked]]).toStrictEqual([I18N.SUPPORTED_LOCALES, [VENDOR]])
  })

  it("reads skills without references in name order, and no pages where the docs folder is missing", () => {
    const other = "add-route"
    const root = createSkillsRepository({
      files: { [FILE]: skillSource(""), [`${AGENT_FILES.AGENTS.SKILLS}/${other}/${AGENT_FILES.SKILL.FILE}`]: skillSource("") },
    })

    expect(readOwnSkills({ own: [NAME, other], root }).map(({ folder, references }) => [folder, references])).toStrictEqual([
      [other, []],
      [NAME, []],
    ])
    expect(skillRepository(root).pages).toStrictEqual([])
  })
})

describe(checkOwnSkills, () => {
  it("prints that the own skills passed and leaves the exit code alone", () => {
    const output = captureProgramOutput()
    const root = createSkillsRepository({ files: skillFiles(), tracked: true })
    linkSkill(root)

    checkOwnSkills(root)

    expect(output.stdout()).toBe(`${CHECKS.PASSED.OWN_SKILLS}\n`)
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("prints every problem of an own skill that drifted and fails", () => {
    const output = captureProgramOutput()

    checkOwnSkills(createSkillsRepository({ files: skillFiles(), tracked: true }))

    expect(output.stderr()).toBe(
      `✗ The repository's own skills drifted:\n  ${SKILLS.CLAUDE_DIRECTORY}/${NAME} must be a link to ${linkTarget(NAME)}, so Claude Code finds the skill\n`,
    )
    expect(output.stdout()).toBe("")
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("checks the working directory, where bun run starts it, when it is given no repository", () => {
    const output = captureProgramOutput()

    checkOwnSkills()

    expect(output.stdout()).toBe(`${CHECKS.PASSED.OWN_SKILLS}\n`)
  })
})
