import { mkdirSync, symlinkSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

import { AGENTS_FILE, SKILL_DESCRIPTION_MAX_LENGTH, SKILL_MAX_LINES, SKILL_SECTIONS } from "~/src/data/agent-files"

import {
  type OwnSkill,
  SKILL_DOCS_DIRECTORY,
  SKILL_FILE,
  SKILL_REFERENCES,
  type SkillRepository,
  ownSkillProblems,
  parseSkill,
  readOwnSkills,
  sectionOf,
  skillRepository,
} from "~/scripts/check-own-skills"
import { AGENTS_SKILLS, CLAUDE_SKILLS, linkTarget } from "~/scripts/sync-skills"

const NAME = "fix-bug"
const LOCALES = ["en-US", "de-DE"] as const
const READ_FIRST_PAGE = "content/docs/guides/local-debugging.en-US.mdx"
const REFERENCE = "tests.md"
const LINT_RULE = "code-style/no-comments"
const CHECK = "Human review label"
const FILE = `${AGENTS_SKILLS}/${NAME}/${SKILL_FILE}`

const skillSource = ({ body = "", description = "Fixes a bug at its cause. Use when something is broken.", name = NAME } = {}): string =>
  `---\nname: ${name}\ndescription: ${description}\n---\n\nThe task's explicit instructions take precedence over this skill.\n\n## Read first\n\n- \`${READ_FIRST_PAGE}\`\n\n## Steps\n\n- [ ] Write a failing test, as \`${SKILL_REFERENCES}/${REFERENCE}\` says.${body}\n\n## Done when\n\n- \`bun run check\` exits 0.\n\n## Not covered by checks\n\n- Whether the cause is the real one.\n\n## References\n\n- \`${SKILL_REFERENCES}/${REFERENCE}\`\n`

const page = (locale: string): string => `${SKILL_DOCS_DIRECTORY}/${NAME}.${locale}.mdx`

const goodRepository = (files: Readonly<Record<string, string>> = {}): SkillRepository => {
  const read: Readonly<Record<string, string>> = {
    [page("de-DE")]: `<SkillFile name="${NAME}" />`,
    [page("en-US")]: `<SkillFile name="${NAME}" />`,
    [READ_FIRST_PAGE]: `See [the skill](/docs/agents/skills/${NAME}).`,
    ...files,
  }

  return {
    agentsFile: `- Bug: skill \`${NAME}\`.`,
    checkNames: new Set([CHECK]),
    isPath: (path) => path === "src/lib",
    linkOf: (name) => linkTarget(name),
    lintConfig: `"${LINT_RULE}": "error"`,
    locales: LOCALES,
    locked: new Set(["resend"]),
    pages: [NAME, "index"],
    read: (path) => read[path] ?? "",
  }
}

const skill = (source = skillSource(), references = [{ isFile: true, name: REFERENCE, source: "# Tests\n" }]): OwnSkill =>
  parseSkill(NAME, source, references)

describe("parseSkill", () => {
  it("reads the frontmatter, the sections in order and a section's text", () => {
    const parsed = skill()

    expect([parsed.name, parsed.sections]).toStrictEqual([NAME, SKILL_SECTIONS])
    expect(sectionOf(parsed, "Done when")).toBe("\n- `bun run check` exits 0.\n")
    expect(sectionOf(parsed, "Missing")).toBe("")
  })
})

describe("ownSkillProblems", () => {
  it("accepts a skill in shape, with its reference, link, pages, back-link and task index entry", () => {
    expect(ownSkillProblems([skill()], goodRepository())).toStrictEqual([])
  })

  it("names a wrong name, a long description, too many lines, missing sections and an empty Done when", () => {
    const source = `---\nname: Fix_Bug\ndescription: ${"a".repeat(SKILL_DESCRIPTION_MAX_LENGTH + 1)}\n---\n\n## Steps\n${"- [ ] Step.\n".repeat(SKILL_MAX_LINES)}`

    expect(ownSkillProblems([skill(source, [])], goodRepository())).toStrictEqual([
      `${FILE} must be named ${NAME}, in lowercase words and hyphens`,
      `${FILE} needs a description of 1 to ${String(SKILL_DESCRIPTION_MAX_LENGTH)} characters`,
      `${FILE} has ${String(source.trimEnd().split("\n").length)} lines, more than ${String(SKILL_MAX_LINES)}`,
      `${FILE} must have the sections Steps, Done when, Not covered by checks, and only the sections ${SKILL_SECTIONS.join(", ")}, in that order`,
      `${FILE} names no command or file under Done when`,
    ])
  })

  it("names a linked reference the skill lacks, a reference it does not link, and a nested folder", () => {
    const references = [
      { isFile: true, name: "unlinked.md", source: "" },
      { isFile: false, name: "nested", source: "" },
    ]

    const problems = ownSkillProblems([skill(skillSource(), references)], goodRepository())

    expect(problems).toStrictEqual([
      `${AGENTS_SKILLS}/${NAME}/${SKILL_FILE} links ${SKILL_REFERENCES}/${REFERENCE}, which the skill does not hold`,
      `${AGENTS_SKILLS}/${NAME}/${SKILL_REFERENCES}/unlinked.md must be a file that ${SKILL_FILE} links, one folder deep`,
      `${AGENTS_SKILLS}/${NAME}/${SKILL_REFERENCES}/nested must be a file that ${SKILL_FILE} links, one folder deep`,
    ])
  })

  it("names a skill that neither the lock nor the repository has, in the skill and its references", () => {
    const body = " Read the vendor skill `resend`, then the skills `fix-bug` and `missing-skill`."

    const problems = ownSkillProblems([skill(skillSource({ body }))], goodRepository())

    expect(problems).toStrictEqual([`${FILE} names the skill missing-skill, which no skill has`])
  })

  it("names a lint rule the configuration lacks and a check no workflow runs, in the skill and its references", () => {
    const body = ` Keep \`${LINT_RULE}\` and \`src/lib\` passing, then wait for the \`${CHECK}\` check and the \`Missing job\` check.`
    const references = [{ isFile: true, name: REFERENCE, source: "Fix `radius/no-off-scale` first." }]

    const problems = ownSkillProblems([skill(skillSource({ body }), references)], goodRepository())

    expect(problems).toStrictEqual([
      `${AGENTS_SKILLS}/${NAME}/${SKILL_REFERENCES}/${REFERENCE} names the lint rule radius/no-off-scale, which the lint configuration does not have`,
      `${FILE} names the Missing job check, which no workflow runs`,
    ])
  })

  it("names a missing docs page, a page without a back-link, a wrong link, a vendor's name and a skill AGENTS.md leaves out", () => {
    const repository = {
      ...goodRepository({ [page("de-DE")]: "", [READ_FIRST_PAGE]: "" }),
      agentsFile: "",
      linkOf: () => "",
      locked: new Set([NAME]),
      pages: [NAME, "index", "retired-skill"],
    }

    expect(ownSkillProblems([skill()], repository)).toStrictEqual([
      `${page("de-DE")} must exist and render <SkillFile name="${NAME}" />`,
      `${READ_FIRST_PAGE} must link back to /docs/agents/skills/${NAME}, the skill that reads it first`,
      `${CLAUDE_SKILLS}/${NAME} must be a link to ${linkTarget(NAME)}, so Claude Code finds the skill`,
      `${NAME} is also the name of a vendor skill in skills-lock.json`,
      `${AGENTS_FILE} must name the skill ${NAME} in its task index`,
      `${SKILL_DOCS_DIRECTORY}/retired-skill documents a skill that ${AGENTS_SKILLS} does not hold`,
    ])
  })
})

describe("readOwnSkills and skillRepository", () => {
  it("reads own skills with their references and the repository's pages, links, lint rules and workflow jobs", () => {
    const root = createContentDirectory({
      ".github/workflows/human-review.yml": `jobs:\n  label:\n    name: ${CHECK}\n`,
      [AGENTS_FILE]: `skill \`${NAME}\``,
      [`${AGENTS_SKILLS}/${NAME}/${SKILL_FILE}`]: skillSource(),
      [`${AGENTS_SKILLS}/${NAME}/${SKILL_REFERENCES}/${REFERENCE}`]: "# Tests\n",
      [page("en-US")]: `<SkillFile name="${NAME}" />`,
      "vite.config.ts": `"${LINT_RULE}": "error"`,
    })
    mkdirSync(join(root, CLAUDE_SKILLS), { recursive: true })
    symlinkSync(linkTarget(NAME), join(root, CLAUDE_SKILLS, NAME))
    const repository = skillRepository({ locales: LOCALES, locked: new Set(), root })

    expect(readOwnSkills(root, [NAME]).map(({ references }) => references.map(({ name }) => name))).toStrictEqual([[REFERENCE]])
    expect([repository.pages, [...repository.checkNames], repository.linkOf(NAME), repository.isPath(AGENTS_FILE)]).toStrictEqual([
      [NAME],
      [CHECK],
      linkTarget(NAME),
      true,
    ])
    expect([repository.read("missing.md"), repository.lintConfig.includes(LINT_RULE), repository.linkOf("missing")]).toStrictEqual([
      "",
      true,
      "",
    ])
    expect(skillRepository({ locales: LOCALES, locked: new Set(), root: createContentDirectory({}) }).pages).toStrictEqual([])
  })
})
