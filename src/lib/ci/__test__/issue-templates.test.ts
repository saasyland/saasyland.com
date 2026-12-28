import { describe, expect, it } from "vite-plus/test"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { ISSUE_TEMPLATES } from "~/src/modules/_core/constants/issue-templates"
import { TEMPLATE_SECTIONS } from "~/src/modules/_core/constants/template-sections"
import type { Ci } from "~/src/modules/_core/types/ci"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { issueProblems, issueTemplateOf, sectionProblems } from "~/src/lib/ci/issue-templates"

const { CHANGES, SUMMARY, TESTING } = TEMPLATE_SECTIONS.SECTION
const NUMBER = 1064
const PARENT = 1039
const TYPES = Object.values(TEMPLATE_SECTIONS.ISSUE_TYPE)

const missing = (title: string): string => `Section "${title}" is missing: add the heading "## ${title}" and complete it.`
const empty = (title: string): string => `Section "${title}" is empty: complete it, or write "Not applicable" and the reason.`
const unexplained = (title: string): string => `Section "${title}" says "Not applicable" without the reason: add it.`

const written = ({ marks = "##", titles }: { readonly marks?: string; readonly titles: readonly string[] }): string =>
  titles.map((title) => `${marks} ${title}\n\nText of the section.`).join("\n\n")

const story = {
  body: "",
  issueType: { name: TEMPLATE_SECTIONS.ISSUE_TYPE.STORY },
  labels: [TEMPLATE_SECTIONS.ISSUE_LABEL.STORY],
  number: PARENT,
  title: "Plan and track work on GitHub",
}

const task: Ci["templateIssue"] = {
  body: written({ titles: ISSUE_TEMPLATES.TASK.sections }),
  issueType: { name: TEMPLATE_SECTIONS.ISSUE_TYPE.TASK },
  labels: [TEMPLATE_SECTIONS.ISSUE_LABEL.TASK],
  number: NUMBER,
  parent: story,
  title: "Use one set of templates",
}

const bug: Ci["templateIssue"] = {
  ...task,
  body: written({ marks: "###", titles: ISSUE_TEMPLATES.BUG.sections }),
  issueType: { name: TEMPLATE_SECTIONS.ISSUE_TYPE.BUG },
  labels: [TEMPLATE_SECTIONS.ISSUE_LABEL.BUG],
  parent: null,
}

const problemsOf = (issue: Partial<Ci["templateIssue"]>): string[] => issueProblems({ issue: { ...task, ...issue }, types: TYPES })

describe(sectionProblems, () => {
  it.each(["##", "###"])("accepts complete sections under %s headings, with headings of their own", (marks) => {
    const markdown = `${written({ marks, titles: [SUMMARY] })}\n\n#### Detail\n\nMore.\n\n${written({ marks, titles: [CHANGES] })}`

    expect(sectionProblems({ markdown, titles: [SUMMARY, CHANGES] })).toStrictEqual([])
  })

  it("reads a heading as GitHub shows it, with spaces after it or closing marks", () => {
    const markdown = `## ${SUMMARY}  \n\nText.\n\n## ${CHANGES} ##\n\nText.\n\n##\n`

    expect(sectionProblems({ markdown, titles: [SUMMARY, CHANGES] })).toStrictEqual([])
  })

  it("keeps a deeper heading with the name of another section inside its own section", () => {
    const markdown = `## ${CHANGES}\n\n### ${TESTING}\n\nText.\n\n## ${TESTING}\n\n<!-- Name each command. -->`

    expect(sectionProblems({ markdown, titles: [CHANGES, TESTING] })).toStrictEqual([empty(TESTING)])
  })

  it("names each missing section, and reads no heading inside a code block or a comment", () => {
    const markdown = `\`\`\`md\n## ${SUMMARY}\n\nText.\n\`\`\`\n\n<!--\n## ${CHANGES}\n\nText.\n-->`

    expect(sectionProblems({ markdown, titles: [SUMMARY, CHANGES] })).toStrictEqual([missing(SUMMARY), missing(CHANGES)])
  })

  it.each([
    ["nothing", ""],
    ["only the guidance of the template", "<!-- State what changes.\n\nAnd why. -->"],
    ["guidance with spaces after it", "<!-- State what changes. -->  "],
    ["two comments on one line", "<!-- State what changes. --> <!-- And why. -->"],
    ["a comment beside the unfinished line of the template", "Closes #<!-- the number -->"],
    ["the text that GitHub writes for an empty field", "_No response_"],
    ["the unfinished line of the template", "Closes #"],
    ["text of a section that is in no template", "## Decisions\n\nText."],
  ])("names a section that holds %s", (_content, text) => {
    const markdown = `## ${SUMMARY}\n\n${text}\n\n## ${TESTING}\n\n![Screenshot](https://example.com/a.png)`

    expect(sectionProblems({ markdown, titles: [SUMMARY, TESTING] })).toStrictEqual([empty(SUMMARY)])
  })

  it("counts text beside a comment as an answer", () => {
    const markdown = `## ${SUMMARY}\n\n<!-- Guidance. --> The answer.\n\n## ${TESTING}\n\n<!-- One. -->\n<!-- Two. -->`

    expect(sectionProblems({ markdown, titles: [SUMMARY, TESTING] })).toStrictEqual([empty(TESTING)])
  })

  it("counts no text after a comment that nothing closes, because GitHub hides it", () => {
    const markdown = `## ${SUMMARY}\n\n<!-- State what changes.\n\nThe answer.`

    expect(sectionProblems({ markdown, titles: [SUMMARY] })).toStrictEqual([empty(SUMMARY)])
  })

  it("requires a reason beside Not applicable", () => {
    const markdown = `## ${SUMMARY}\r\n\r\nNot applicable.\r\n\r\n## ${TESTING}\r\n\r\nNot applicable: only a comment changes.`

    expect(sectionProblems({ markdown, titles: [SUMMARY, TESTING] })).toStrictEqual([unexplained(SUMMARY)])
  })

  it("takes no comment beside Not applicable for its reason", () => {
    const markdown = `## ${SUMMARY}\n\nNot applicable <!-- Say why. -->`

    expect(sectionProblems({ markdown, titles: [SUMMARY] })).toStrictEqual([unexplained(SUMMARY)])
  })
})

describe(issueTemplateOf, () => {
  const unnamed = { ...task, issueType: null, labels: [] }

  it("takes the upstream label before the type, the type before another label, and a label where no type exists", () => {
    expect(issueTemplateOf({ ...task, labels: [TEMPLATE_SECTIONS.ISSUE_LABEL.TASK, TEMPLATE_SECTIONS.ISSUE_LABEL.UPSTREAM] })).toBe(
      ISSUE_TEMPLATES.UPSTREAM_BUG,
    )
    expect(issueTemplateOf({ ...task, labels: [TEMPLATE_SECTIONS.ISSUE_LABEL.ENHANCEMENT] })).toBe(ISSUE_TEMPLATES.TASK)
    expect(issueTemplateOf({ ...unnamed, labels: [TEMPLATE_SECTIONS.ISSUE_LABEL.EPIC] })).toBe(ISSUE_TEMPLATES.EPIC)
  })

  it.each(Object.values(ISSUE_TEMPLATES))("recognises an issue of $file without a type or a label by its sections", (template) => {
    const body = written({ marks: "###", titles: template.sections })

    expect(issueTemplateOf({ ...unnamed, body })).toBe(template)
  })

  it("recognises a bug in another project by its sections before the type and the label that it shares with a task", () => {
    const body = written({ marks: "###", titles: ISSUE_TEMPLATES.UPSTREAM_BUG.sections })

    expect(issueTemplateOf({ ...task, body })).toBe(ISSUE_TEMPLATES.UPSTREAM_BUG)
    expect(issueTemplateOf({ ...task, body, issueType: null })).toBe(ISSUE_TEMPLATES.UPSTREAM_BUG)
  })

  it("finds no template for other text", () => {
    expect(issueTemplateOf({ ...unnamed, body: "It does not work." })).toBeUndefined()
  })
})

describe(issueProblems, () => {
  it("accepts a task with its sections, its type and a story as its parent", () => {
    expect(problemsOf({})).toStrictEqual([])
  })

  it("accepts a bug without a parent once a maintainer has added the section for its pull request", () => {
    const section = TEMPLATE_SECTIONS.SECTION.PULL_REQUEST_AND_PREVIEW

    expect(problemsOf(bug)).toStrictEqual([missing(section)])
    expect(problemsOf({ ...bug, body: `${bug.body}\n\n${written({ titles: [section] })}` })).toStrictEqual([])
  })

  it("asks for no preview on an issue that tracks a bug in another project", () => {
    const body = written({ titles: ISSUE_TEMPLATES.UPSTREAM_BUG.sections })

    expect(problemsOf({ body, labels: [TEMPLATE_SECTIONS.ISSUE_LABEL.TASK, TEMPLATE_SECTIONS.ISSUE_LABEL.UPSTREAM] })).toStrictEqual([])
  })

  it.each([
    [
      "a visitor's issue that waits for a maintainer",
      { labels: [TEMPLATE_SECTIONS.ISSUE_LABEL.BUG, TEMPLATE_SECTIONS.ISSUE_LABEL.NEEDS_TRIAGE] },
    ],
    ["the updates report that CI writes", { issueType: null, labels: [], title: DEPENDENCIES.UPDATES.ISSUE_TITLE }],
  ])("skips %s", (_issue, issue) => {
    expect(problemsOf({ ...issue, body: "" })).toStrictEqual([])
  })

  it("names a missing parent and a parent of another kind, with the command that corrects it", () => {
    const correction = `set it under "Relationships", or with \`gh issue edit ${NUMBER} --parent <number of the story>\`.`

    expect(problemsOf({ parent: null })).toStrictEqual([`It has no parent story: ${correction}`])
    expect(problemsOf({ parent: { ...story, issueType: null, labels: [TEMPLATE_SECTIONS.ISSUE_LABEL.EPIC] } })).toStrictEqual([
      `Its parent, #${PARENT}, is not a story: ${correction}`,
    ])
  })

  it("names a missing type where the repository has that type, and accepts the label alone where it has not", () => {
    const issue = { ...task, issueType: null }

    expect(issueProblems({ issue, types: TYPES })).toStrictEqual([
      `Its issue type is not Task: set it in the sidebar, or with \`gh issue edit ${NUMBER} --type Task\`.`,
    ])
    expect(issueProblems({ issue, types: [] })).toStrictEqual([])
  })

  it("asks for a label when an issue follows no template", () => {
    expect(problemsOf({ body: "It does not work.", issueType: null, labels: [] })).toStrictEqual([
      "It follows no template: add the label epic, story, task, bug or upstream, and the sections of that template.",
    ])
  })
})

describe("the schemas of GitHub's answers", () => {
  it("reads the names of labels in any case, and of issue types, which a repository can lack", () => {
    const labels = { nodes: [{ name: "Task" }] }

    expect(ciZodSchemas.templateIssue.parse({ ...task, labels, parent: null }).labels).toStrictEqual([TEMPLATE_SECTIONS.ISSUE_LABEL.TASK])
    expect(ciZodSchemas.issueTypes.parse({ nodes: [{ name: TEMPLATE_SECTIONS.ISSUE_TYPE.TASK }] })).toStrictEqual([
      TEMPLATE_SECTIONS.ISSUE_TYPE.TASK,
    ])
    expect(ciZodSchemas.issueTypes.parse(null)).toStrictEqual([])
  })
})
