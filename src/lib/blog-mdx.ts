import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import { unified } from "unified"
import * as zod from "zod"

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
