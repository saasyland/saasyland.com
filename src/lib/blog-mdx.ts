import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import { unified } from "unified"
import * as zod from "zod"

import { POST_COMPONENTS } from "~/src/integrations/fumadocs/fumadocs.constants"

import { attempt } from "~/src/lib/result"

const FRONTMATTER_SCOPE = "frontmatter"
const FRONTMATTER_FIELD = "faq"
const POST_IMAGE = /^\/images\/(?:[\w-]+\/)*[\w-]+\.[a-z]+$/u

const lineSchema = zod.object({ line: zod.number() })

const treeNodeSchema = zod.object({
  children: zod.array(zod.unknown()).default([]),
  position: zod.object({ start: lineSchema }),
  type: zod.string(),
})

const elementSchema = zod.object({ attributes: zod.array(zod.unknown()), name: zod.string().nullable() })

const imageSchema = zod.object({ url: zod.string().regex(POST_IMAGE) })

const textAttributeSchema = zod.object({ type: zod.literal("mdxJsxAttribute"), value: zod.string().nullable() })

const identifierSchema = zod.object({ type: zod.literal("Identifier") })

const frontmatterFieldSchema = zod.object({
  computed: zod.literal(false),
  object: identifierSchema.extend({ name: zod.literal(FRONTMATTER_SCOPE) }),
  property: identifierSchema.extend({ name: zod.literal(FRONTMATTER_FIELD) }),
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

const imageProblems = (node: unknown): readonly string[] =>
  imageSchema.safeParse(node).success ? [] : ["an image is not a file under /images/"]

const expressionProblems = (): readonly string[] => ["an expression in braces runs code"]

const PROBLEMS_BY_NODE: Readonly<Record<string, (node: unknown) => readonly string[]>> = {
  image: imageProblems,
  imageReference: imageProblems,
  mdxFlowExpression: expressionProblems,
  mdxJsxFlowElement: elementProblems,
  mdxJsxTextElement: elementProblems,
  mdxTextExpression: expressionProblems,
  mdxjsEsm: () => ["an import or export statement runs code"],
}

const nodeProblems = (node: unknown): readonly string[] => {
  const { children, position, type } = treeNodeSchema.parse(node)
  const problems = PROBLEMS_BY_NODE[type]?.(node) ?? []
  const own = problems.map((problem) => `line ${String(position.start.line)}: ${problem}`)

  return [...own, ...children.flatMap((child) => nodeProblems(child))]
}

export const postMdxProblems = (markdown: string): readonly string[] => {
  const problems = attempt(() => nodeProblems(unified().use(remarkParse).use(remarkMdx).parse(markdown)))

  return problems.ok ? problems.value : ["the MDX does not parse"]
}
