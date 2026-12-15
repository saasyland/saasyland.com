import { createClientOnlyFn } from "@tanstack/react-start"
import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import { unified } from "unified"
import { Document, Scalar, isMap, isScalar, parseDocument } from "yaml"
import * as zod from "zod"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { FORMAT_OPTIONS } from "~/src/data/format"

import { ROUTES } from "~/src/routes"

const BLOG_DIRECTORY = "content/blog"

const CHANGELOG_DIRECTORY = "content/changelog"

const MDX_EXTENSION = ".mdx"

const FRONTMATTER = /^---\r?\n(?<yaml>(?:[\s\S]*?\r?\n)?)---(?:\r?\n|$)/u

const BLOCK_SEPARATOR = "\n\n"

const LEADING_NEWLINES = /^\n+/u

const ISO_DATE_LENGTH = 10

export const isoDate = (date: Date): string => date.toISOString().slice(0, ISO_DATE_LENGTH)

const POST_FORMAT_OPTIONS = { ...FORMAT_OPTIONS, parser: "mdx" } as const

export type FrontmatterValue = boolean | number | string | readonly string[] | undefined

export const postFilePath = ({ locale, slug }: { readonly locale: SupportedLocale; readonly slug: string }): string =>
  `${BLOG_DIRECTORY}/${slug}.${locale}${MDX_EXTENSION}`

export const changelogFilePath = ({ locale, number }: { readonly locale: SupportedLocale; readonly number: number }): string =>
  `${CHANGELOG_DIRECTORY}/${String(number)}.${locale}${MDX_EXTENSION}`

export const postUrl = (slug: string): string => `${ROUTES.BLOG.INDEX}/${slug}`

export const splitPost = (source: string): { readonly body: string; readonly frontmatter: string } => {
  const match = FRONTMATTER.exec(source)
  const frontmatter = match?.groups?.["yaml"] ?? ""

  return { body: source.slice(match?.[0].length ?? 0).replace(LEADING_NEWLINES, ""), frontmatter }
}

const isEmpty = (value: FrontmatterValue): boolean => value === undefined || value === "" || (Array.isArray(value) && value.length === 0)

export const writeFrontmatter = (
  frontmatter: string,
  { fields, quoted }: { readonly fields: Readonly<Record<string, FrontmatterValue>>; readonly quoted: readonly string[] },
): string => {
  const parsed = parseDocument(frontmatter)
  if (frontmatter.length > 0 && !isMap(parsed.contents)) {
    return frontmatter
  }
  const document: Document = isMap(parsed.contents) ? parsed : new Document({})
  for (const [key, value] of Object.entries(fields)) {
    const node = document.get(key, true)
    if (isEmpty(value)) {
      document.delete(key)
    } else if (isScalar(node) && !Array.isArray(value)) {
      node.value = value
    } else {
      const created = document.createNode(value)
      if (isScalar(created) && quoted.includes(key)) {
        created.type = Scalar.QUOTE_DOUBLE
      }
      document.set(key, created)
    }
  }

  return document.toString()
}

export const joinPost = ({ body, frontmatter }: { readonly body: string; readonly frontmatter: string }): string =>
  `---\n${frontmatter}---\n\n${body}`

const parseBlocks = (markdown: string): { readonly blocks: readonly string[]; readonly isValid: boolean } => {
  try {
    const { children } = unified().use(remarkParse).use(remarkMdx).parse(markdown)
    return { blocks: children.map(({ position }) => markdown.slice(position?.start.offset, position?.end.offset)), isValid: true }
  } catch {
    return { blocks: [], isValid: false }
  }
}

export const mergeEditedBody = ({
  edited,
  normalized,
  original,
}: {
  readonly edited: string
  readonly normalized: string
  readonly original: string
}): string => {
  const originalBlocks = parseBlocks(original)
  const normalizedBlocks = parseBlocks(normalized)
  const editedBlocks = parseBlocks(edited)

  if (
    !originalBlocks.isValid ||
    !normalizedBlocks.isValid ||
    !editedBlocks.isValid ||
    originalBlocks.blocks.length !== normalizedBlocks.blocks.length
  ) {
    return edited
  }

  const pairs = originalBlocks.blocks.map((source, index) => ({ normalized: normalizedBlocks.blocks[index], source }))
  let next = 0
  const merged = editedBlocks.blocks.map((block) => {
    const index = pairs.findIndex((pair, position) => position >= next && pair.normalized === block)
    const pair = pairs[index]
    if (pair === undefined) {
      return block
    }
    next = index + 1
    return pair.source
  })

  return `${merged.join(BLOCK_SEPARATOR)}\n`
}

export const formatPost = createClientOnlyFn(async (source: string): Promise<string> => {
  const [{ format }, markdown, yaml] = await Promise.all([
    import("prettier/standalone"),
    import("prettier/plugins/markdown"),
    import("prettier/plugins/yaml"),
  ])

  return format(source, { ...POST_FORMAT_OPTIONS, plugins: [markdown, yaml] })
})

export const POST_COMPONENTS = [
  "ActivationLimit",
  "Callout",
  "Card",
  "Cards",
  "HeadStartTable",
  "PostFaq",
  "RepositoryFact",
  "RepositoryTable",
  "ScaffoldCommand",
  "Step",
  "Steps",
  "TierPrice",
  "TierPriceInHours",
] as const

const MDX_NODE = {
  ESM: "mdxjsEsm",
  FLOW_ELEMENT: "mdxJsxFlowElement",
  FLOW_EXPRESSION: "mdxFlowExpression",
  TEXT_ELEMENT: "mdxJsxTextElement",
  TEXT_EXPRESSION: "mdxTextExpression",
} as const

const FRONTMATTER_SCOPE = "frontmatter"

const lineSchema = zod.object({ line: zod.number() })

const treeNodeSchema = zod.object({
  children: zod.array(zod.unknown()).default([]),
  position: zod.object({ start: lineSchema }),
  type: zod.string(),
})

const elementSchema = zod.object({ attributes: zod.array(zod.unknown()), name: zod.string().nullable() })

const textAttributeSchema = zod.object({ type: zod.literal("mdxJsxAttribute"), value: zod.string().nullable() })

const identifierSchema = zod.object({ type: zod.literal("Identifier") })

const frontmatterFieldSchema = zod.object({
  computed: zod.literal(false),
  object: identifierSchema.extend({ name: zod.literal(FRONTMATTER_SCOPE) }),
  property: identifierSchema,
  type: zod.literal("MemberExpression"),
})

const literalSchema = zod.object({ type: zod.literal("Literal") })

const dataStatementSchema = zod.object({
  expression: zod.union([literalSchema, frontmatterFieldSchema]),
  type: zod.literal("ExpressionStatement"),
})

const dataProgramSchema = zod.object({ body: zod.tuple([dataStatementSchema]) })

const dataAttributeSchema = zod.object({
  type: zod.literal("mdxJsxAttribute"),
  value: zod.object({ data: zod.object({ estree: dataProgramSchema }) }),
})

const postComponents: ReadonlySet<string> = new Set(POST_COMPONENTS)

const isData = (attribute: unknown): boolean =>
  textAttributeSchema.safeParse(attribute).success || dataAttributeSchema.safeParse(attribute).success

const elementProblems = (node: unknown): readonly string[] => {
  const { attributes, name } = elementSchema.parse(node)
  const tag = `<${name ?? ""}>`

  if (name === null || !postComponents.has(name)) {
    return [`${tag} is not one of the components a post may use`]
  }

  if (attributes.every((attribute) => isData(attribute))) {
    return []
  }

  return [`${tag} has an attribute that is code rather than text, a literal or a frontmatter field`]
}

const ownProblems = (type: string, node: unknown): readonly string[] => {
  switch (type) {
    case MDX_NODE.ESM: {
      return ["an import or export statement runs code"]
    }
    case MDX_NODE.FLOW_EXPRESSION:
    case MDX_NODE.TEXT_EXPRESSION: {
      return ["an expression in braces runs code"]
    }
    case MDX_NODE.FLOW_ELEMENT:
    case MDX_NODE.TEXT_ELEMENT: {
      return elementProblems(node)
    }
    default: {
      return []
    }
  }
}

const nodeProblems = (node: unknown): readonly string[] => {
  const { children, position, type } = treeNodeSchema.parse(node)
  const own = ownProblems(type, node).map((problem) => `line ${String(position.start.line)}: ${problem}`)

  return [...own, ...children.flatMap((child) => nodeProblems(child))]
}

export const postMdxProblems = (markdown: string): readonly string[] => {
  try {
    return nodeProblems(unified().use(remarkParse).use(remarkMdx).parse(markdown))
  } catch {
    return ["the MDX does not parse"]
  }
}
