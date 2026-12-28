import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import { unified } from "unified"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { fumadocsZodSchemas } from "~/src/integrations/fumadocs/fumadocs.zod"

import { attempt } from "~/src/lib/errors/result"

const postComponents: ReadonlySet<string> = new Set(FUMADOCS.POST_COMPONENTS)

const isData = (attribute: unknown): boolean =>
  fumadocsZodSchemas.textAttribute.safeParse(attribute).success || fumadocsZodSchemas.dataAttribute.safeParse(attribute).success

const elementProblems = (node: unknown): readonly string[] => {
  const { attributes, name } = fumadocsZodSchemas.blogMdxElement.parse(node)
  const tag = `<${name}>`

  const isPlain = attributes.every((attribute) => isData(attribute))

  if (postComponents.has(name)) {
    return isPlain ? [] : [`${tag} has an attribute that is code rather than text, a literal or a frontmatter field`]
  }

  return [`${tag} is not one of the components a post may use`]
}

const imageProblems = (node: unknown): readonly string[] =>
  fumadocsZodSchemas.image.safeParse(node).success ? [] : ["an image is not a file under /images/"]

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
  const { children, position, type } = fumadocsZodSchemas.treeNode.parse(node)
  const problems = PROBLEMS_BY_NODE[type]?.(node) ?? []
  const own = problems.map((problem) => `line ${position.start.line}: ${problem}`)

  return [...own, ...children.flatMap((child) => nodeProblems(child))]
}

export const postMdxProblems = (markdown: string): readonly string[] => {
  const problems = attempt(() => nodeProblems(unified().use(remarkParse).use(remarkMdx).parse(markdown)))

  return problems.ok ? problems.value : ["the MDX does not parse"]
}
