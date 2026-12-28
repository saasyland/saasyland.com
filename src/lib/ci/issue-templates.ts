import remarkParse from "remark-parse"
import { unified } from "unified"
import type * as zod from "zod"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { ISSUE_TEMPLATES } from "~/src/modules/_core/constants/issue-templates"
import { TEMPLATE_SECTIONS } from "~/src/modules/_core/constants/template-sections"
import type { Ci } from "~/src/modules/_core/types/ci"
import type { IssueTemplates } from "~/src/modules/_core/types/issue-templates"
import type { ciZodSchemas } from "~/src/modules/_core/zod/ci"

const KIND_LABELS = `${TEMPLATE_SECTIONS.ISSUE_LABEL.EPIC}, ${TEMPLATE_SECTIONS.ISSUE_LABEL.STORY}, ${TEMPLATE_SECTIONS.ISSUE_LABEL.TASK}, ${TEMPLATE_SECTIONS.ISSUE_LABEL.BUG} or ${TEMPLATE_SECTIONS.ISSUE_LABEL.UPSTREAM}`
const SECTION_DEPTH = 2
const TEXT_DEPTH = Number.POSITIVE_INFINITY
const COMMENT_START = "<!--"
const COMMENT_END = "-->"
const UNANSWERED = /^(?:_No response_|Closes #)?$/u
const NOT_APPLICABLE_ALONE = /^not applicable\W*$/iu

interface Block {
  readonly source: string
  readonly title: string
}

const withoutComments = (markdown: string): string =>
  markdown
    .split(COMMENT_START)
    .map((part, index) => (index === 0 ? part : part.split(COMMENT_END).slice(1).join(COMMENT_END)))
    .join("")

const partsOf = (
  markdown: string,
): {
  readonly depth: number
  readonly heading: string
  readonly source: string
}[] =>
  unified()
    .use(remarkParse)
    .parse(markdown)
    .children.map((node) => {
      const source = markdown.slice(node.position?.start.offset, node.position?.end.offset)

      if (node.type === "heading") {
        const [first] = node.children
        const [last] = node.children.toReversed()
        const heading = markdown.slice(first?.position?.start.offset, last?.position?.end.offset)

        return { depth: node.depth, heading, source }
      }

      return { depth: TEXT_DEPTH, heading: "", source }
    })

const blocksOf = ({ markdown, titles }: { readonly markdown: string; readonly titles: readonly string[] }): Block[] => {
  const blocks: Block[] = []
  const parts = partsOf(markdown)
  const partsByHeading = Map.groupBy(parts, ({ heading }) => heading)
  const depths = new Map(titles.map((title) => [title, Math.min(...(partsByHeading.get(title) ?? []).map(({ depth }) => depth))]))
  let title = ""

  for (const { depth, heading, source } of parts) {
    if (depths.get(heading) === depth) {
      title = heading
      blocks.push({ source: "", title })
    } else if (depth <= SECTION_DEPTH) {
      title = ""
    } else {
      blocks.push({ source: withoutComments(source), title })
    }
  }

  return blocks
}

const hasEverySection = ({
  body,
  template: { sections },
}: {
  readonly body: string
  readonly template: IssueTemplates["template"]
}): boolean => {
  const written = blocksOf({ markdown: body, titles: sections }).map(({ title }) => title)

  return new Set(sections).isSubsetOf(new Set(written))
}

export const sectionProblems = ({ markdown, titles }: { readonly markdown: string; readonly titles: readonly string[] }): string[] => {
  const blocksByTitle = Map.groupBy(blocksOf({ markdown, titles }), ({ title }) => title)

  return titles.flatMap((title) => {
    const own = blocksByTitle.get(title) ?? []
    const text = own
      .map(({ source }) => source)
      .join("\n")
      .trim()

    if (own.length === 0) {
      return [`Section "${title}" is missing: add the heading "## ${title}" and complete it.`]
    }

    if (UNANSWERED.test(text)) {
      return [`Section "${title}" is empty: complete it, or write "Not applicable" and the reason.`]
    }

    if (NOT_APPLICABLE_ALONE.test(text)) {
      return [`Section "${title}" says "Not applicable" without the reason: add it.`]
    }

    return []
  })
}

export const issueTemplateOf = ({
  body,
  issueType,
  labels,
}: zod.infer<typeof ciZodSchemas.parent>): IssueTemplates["template"] | undefined => {
  const templates = Object.values(ISSUE_TEMPLATES)
  const ownLabels = new Set(labels)

  if (ownLabels.has(TEMPLATE_SECTIONS.ISSUE_LABEL.UPSTREAM) || hasEverySection({ body, template: ISSUE_TEMPLATES.UPSTREAM_BUG })) {
    return ISSUE_TEMPLATES.UPSTREAM_BUG
  }

  return (
    templates.find(({ type = "" }) => type === issueType?.name) ??
    templates.find(({ label }) => ownLabels.has(label)) ??
    templates.find((template) => hasEverySection({ body, template }))
  )
}

const typeProblems = ({ issue, type }: { readonly issue: Ci["templateIssue"]; readonly type: string }): string[] => {
  if (issue.issueType?.name === type) {
    return []
  }

  return [`Its issue type is not ${type}: set it in the sidebar, or with \`gh issue edit ${issue.number} --type ${type}\`.`]
}

const parentProblems = ({ issue, parentType }: { readonly issue: Ci["templateIssue"]; readonly parentType: string }): string[] => {
  const name = parentType.toLowerCase()
  const correction = `set it under "Relationships", or with \`gh issue edit ${issue.number} --parent <number of the ${name}>\`.`

  if (!issue.parent) {
    return [`It has no parent ${name}: ${correction}`]
  }

  if (issueTemplateOf(issue.parent)?.type === parentType) {
    return []
  }

  return [`Its parent, #${issue.parent.number}, is not a ${name}: ${correction}`]
}

export const issueProblems = ({ issue, types }: { readonly issue: Ci["templateIssue"]; readonly types: readonly string[] }): string[] => {
  if (issue.labels.includes(TEMPLATE_SECTIONS.ISSUE_LABEL.NEEDS_TRIAGE) || issue.title === DEPENDENCIES.UPDATES.ISSUE_TITLE) {
    return []
  }

  const template = issueTemplateOf(issue)

  if (template) {
    const { acceptedSections = [], parent, sections, type } = template

    return [
      ...sectionProblems({ markdown: issue.body, titles: [...sections, ...acceptedSections] }),
      ...(type && types.includes(type) ? typeProblems({ issue, type }) : []),
      ...(parent ? parentProblems({ issue, parentType: parent }) : []),
    ]
  }

  return [`It follows no template: add the label ${KIND_LABELS}, and the sections of that template.`]
}
