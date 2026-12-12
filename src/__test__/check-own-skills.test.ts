import { mkdirSync, symlinkSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

import {
  SKILL_DESCRIPTION_MAX_LENGTH,
  SKILL_MAX_LINES,
  SKILL_SECTIONS,
  type SkillRepository,
  docsLocales,
  linkReader,
  listedCode,
  ownSkillProblems,
  parseSkill,
  sectionOf,
  skillPage,
  skillPages,
} from "~/scripts/check-own-skills"
import { CLAUDE_SKILLS, linkTarget } from "~/scripts/sync-skills"

const NAME = "adding-a-route"
const LOCALES = ["en-US", "pl-PL"]
const READ_FIRST = "content/docs/conventions/routes.en-US.mdx"
const DOCS_LINK = `/docs/agents/skills/${NAME}`

const skillSource = ({
  description = "Adds a page route; use when adding a route.",
  name = NAME,
  sections = [...SKILL_SECTIONS],
}: { description?: string; name?: string; sections?: readonly string[] } = {}): string =>
  [
    "---",
    `name: ${name}`,
    `description: ${description}`,
    "---",
    "",
    "The task's explicit instructions take precedence over this skill.",
    ...sections.flatMap((title) => ["", `## ${title}`, "", ...(SECTION_BODIES[title] ?? [])]),
    "",
  ].join("\n")

const SECTION_BODIES: Readonly<Record<string, readonly string[]>> = {
  Docs: [`- \`${DOCS_LINK}\``],
  "Done when": ["- `bun run check` exits 0."],
  "Enforced by": ["- `bun run check`", "- `code-style/no-comments`"],
  Gotchas: ["- A route without a skeleton flashed (#1)."],
  "Not covered by checks": ["- Whether the page reads well."],
  "Read first": [`- \`${READ_FIRST}\``],
  Steps: ["- [ ] Add the path."],
}

const page = (name: string): string => `# ${name}\n\n<SkillFile name="${name}" />\n`

const repository = (overrides: Partial<SkillRepository> = {}): SkillRepository => ({
  agents: `- Routes: \`${NAME}\``,
  codeProblems: () => [],
  linkOf: (name) => linkTarget(name),
  locales: LOCALES,
  locked: new Set(),
  pages: [NAME],
  read: (path) => (path === READ_FIRST ? `[skill](${DOCS_LINK})` : page(NAME)),
  ...overrides,
})

describe("parseSkill", () => {
  it("reads the name, the description and the sections of a SKILL.md, and the list of code under a section", () => {
    const skill = parseSkill(NAME, skillSource())

    expect(skill).toMatchObject({
      description: "Adds a page route; use when adding a route.",
      folder: NAME,
      name: NAME,
      sections: [...SKILL_SECTIONS],
    })
    expect(listedCode(sectionOf(skill, "Enforced by"))).toStrictEqual(["bun run check", "code-style/no-comments"])
    expect(sectionOf(skill, "Missing")).toBe("")
    expect(parseSkill(NAME, "# No frontmatter\n")).toMatchObject({ description: "", name: "", sections: [] })
  })
})

describe("ownSkillProblems", () => {
  it("accepts a skill in the format, with its checks, its link, its pages and its line in AGENTS.md", () => {
    const skill = parseSkill(NAME, skillSource())

    expect(ownSkillProblems([skill], repository())).toStrictEqual([])
  })

  it("names every way a skill breaks the format", () => {
    const label = `.agents/skills/${NAME}/SKILL.md`
    const description = "x".repeat(SKILL_DESCRIPTION_MAX_LENGTH + 1)
    const padding = "- more\n".repeat(SKILL_MAX_LINES)
    const long = `${skillSource({ description, name: "Wrong_Name", sections: SKILL_SECTIONS.toReversed() })}${padding}`
    const linesPattern = new RegExp(`^${label} has \\d+ lines, more than ${String(SKILL_MAX_LINES)}$`, "u")

    expect(ownSkillProblems([parseSkill(NAME, long)], repository())).toStrictEqual(
      expect.arrayContaining([
        `${label} must be named ${NAME}, in lowercase words and hyphens`,
        `${label} needs a description of 1 to ${String(SKILL_DESCRIPTION_MAX_LENGTH)} characters`,
        expect.stringMatching(linesPattern),
        `${label} must have the sections ${SKILL_SECTIONS.join(", ")}, in that order`,
      ]),
    )
  })

  it("names references that are gone, missing pages and links, a vendor name, a missing AGENTS.md line and a page without a skill", () => {
    const source = skillSource()
      .replace(`- \`${DOCS_LINK}\``, "- elsewhere")
      .replace(/## Enforced by\n\n- `bun run check`\n- `code-style\/no-comments`/u, "## Enforced by\n")
    const skill = parseSkill(NAME, source)
    const problems = ownSkillProblems(
      [skill],
      repository({
        agents: "",
        codeProblems: (code, label) => [`${label} names ${code}`],
        linkOf: () => "",
        locked: new Set([NAME]),
        pages: [NAME, "index", "orphan"],
        read: () => "",
      }),
    )

    expect(problems).toStrictEqual([
      `.agents/skills/${NAME}/SKILL.md names nothing under Enforced by`,
      `.agents/skills/${NAME}/SKILL.md names ${READ_FIRST}`,
      `.agents/skills/${NAME}/SKILL.md names bun run check`,
      ...LOCALES.map((locale) => `${skillPage(NAME, locale)} must exist and render <SkillFile name="${NAME}" />`),
      `.agents/skills/${NAME}/SKILL.md must link ${DOCS_LINK} under Docs`,
      `${READ_FIRST} must link back to ${DOCS_LINK}, the skill that reads it first`,
      `${CLAUDE_SKILLS}/${NAME} must be a link to ${linkTarget(NAME)}, so Claude Code finds the skill`,
      `${NAME} is also the name of a vendor skill in skills-lock.json`,
      `AGENTS.md must name the skill \`${NAME}\` in its task list`,
      "content/docs/agents/skills/orphan documents a skill that .agents/skills does not hold",
    ])
  })
})

describe("repository readers", () => {
  it("reads the docs locales, the skill pages and the skill links of a repository", () => {
    const root = createContentDirectory({
      "content/docs/agents/skills/adding-a-route.en-US.mdx": page(NAME),
      "content/docs/agents/skills/adding-a-route.pl-PL.mdx": page(NAME),
      "content/docs/meta.en-US.json": "{}",
      "content/docs/meta.pl-PL.json": "{}",
    })
    mkdirSync(join(root, CLAUDE_SKILLS), { recursive: true })
    mkdirSync(join(root, ".agents/skills", NAME), { recursive: true })
    symlinkSync(linkTarget(NAME), join(root, CLAUDE_SKILLS, NAME))

    expect(docsLocales(root).toSorted()).toStrictEqual(LOCALES)
    expect(skillPages(root)).toStrictEqual([NAME])
    expect(skillPages(createContentDirectory({}))).toStrictEqual([])
    expect(linkReader(root)(NAME)).toBe(linkTarget(NAME))
    expect(linkReader(root)("missing")).toBe("")
  })
})
