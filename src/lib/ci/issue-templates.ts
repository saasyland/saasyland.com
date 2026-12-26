import remarkParse from "remark-parse"
import { unified } from "unified"
import * as zod from "zod"

import { ISSUE_LABEL, ISSUE_TEMPLATES, type IssueTemplate } from "~/src/modules/_core/constants/template-sections"

import { UPDATES_ISSUE_TITLE } from "~/src/lib/dependencies/packages"

import { APP_URL } from "~/src/presentation/branding"

export const TEMPLATES_DOCS = `${APP_URL}/docs/conventions/issues-and-pull-requests`

export const TEMPLATE_ISSUE_FRAGMENT = `fragment templateIssue on Issue {
  body
  issueType { name }
  labels(first: 100) { nodes { name } }
  number
  parent { body issueType { name } labels(first: 100) { nodes { name } } number title }
  title
}`

const KIND_LABELS = `${ISSUE_LABEL.EPIC}, ${ISSUE_LABEL.STORY}, ${ISSUE_LABEL.TASK}, ${ISSUE_LABEL.BUG} or ${ISSUE_LABEL.UPSTREAM}`
const SECTION_DEPTH = 2
const TEXT_DEPTH = Number.POSITIVE_INFINITY
const COMMENT_START = "<!--"
const COMMENT_END = "-->"
const UNANSWERED = /^(?:_No response_|Closes #)?$/u
const NOT_APPLICABLE_ALONE = /^not applicable\W*$/iu

const namedSchema = zod.object({ name: zod.string() })
const nodesSchema = zod.object({ nodes: zod.array(namedSchema) })
const labelsSchema = nodesSchema.transform(({ nodes }) => nodes.map(({ name }) => name.toLowerCase()))

const parentSchema = zod.object({
  body: zod.string(),
  issueType: namedSchema.nullable(),
  labels: labelsSchema,
  number: zod.int(),
  title: zod.string(),
})

export const templateIssueSchema = parentSchema.extend({ parent: parentSchema.nullable() })

export const issueTypesSchema = nodesSchema.nullable().transform((types) => (types?.nodes ?? []).map(({ name }) => name))

export type TemplateIssue = zod.infer<typeof templateIssueSchema>

export type ParentIssue = zod.infer<typeof parentSchema>

interface Block {
  readonly source: string
  readonly title: string
}

interface MarkdownPart {
  readonly depth: number
  readonly heading: string
  readonly source: string
}

const withoutComments = (markdown: string): string =>
  markdown
    .split(COMMENT_START)
    .map((part, index) => (index === 0 ? part : part.split(COMMENT_END).slice(1).join(COMMENT_END)))
    .join("")

const partsOf = (markdown: string): MarkdownPart[] =>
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

const hasEverySection = ({ body, template: { sections } }: { readonly body: string; readonly template: IssueTemplate }): boolean => {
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

export const issueTemplateOf = ({ body, issueType, labels }: ParentIssue): IssueTemplate | undefined => {
  const templates = Object.values(ISSUE_TEMPLATES)
  const ownLabels = new Set(labels)

  if (ownLabels.has(ISSUE_LABEL.UPSTREAM) || hasEverySection({ body, template: ISSUE_TEMPLATES.UPSTREAM_BUG })) {
    return ISSUE_TEMPLATES.UPSTREAM_BUG
  }

  return (
    templates.find(({ type = "" }) => type === issueType?.name) ??
    templates.find(({ label }) => ownLabels.has(label)) ??
    templates.find((template) => hasEverySection({ body, template }))
  )
}

const typeProblems = ({ issue, type }: { readonly issue: TemplateIssue; readonly type: string }): string[] => {
  if (issue.issueType?.name === type) {
    return []
  }

  return [`Its issue type is not ${type}: set it in the sidebar, or with \`gh issue edit ${issue.number} --type ${type}\`.`]
}

const parentProblems = ({ issue, parentType }: { readonly issue: TemplateIssue; readonly parentType: string }): string[] => {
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

export const issueProblems = ({ issue, types }: { readonly issue: TemplateIssue; readonly types: readonly string[] }): string[] => {
  if (issue.labels.includes(ISSUE_LABEL.NEEDS_TRIAGE) || issue.title === UPDATES_ISSUE_TITLE) {
    return []
  }

  const template = issueTemplateOf(issue)

  if (template) {
    const { acceptedSections = [], parent = "", sections, type = "" } = template

    return [
      ...sectionProblems({ markdown: issue.body, titles: [...sections, ...acceptedSections] }),
      ...(types.includes(type) ? typeProblems({ issue, type }) : []),
      ...(parent === "" ? [] : parentProblems({ issue, parentType: parent })),
    ]
  }

  return [`It follows no template: add the label ${KIND_LABELS}, and the sections of that template.`]
}
