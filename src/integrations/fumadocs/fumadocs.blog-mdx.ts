import type { Nodes } from "mdast"
import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import { unified } from "unified"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { fumadocsZodSchemas } from "~/src/integrations/fumadocs/fumadocs.zod"

import { attempt } from "~/src/lib/errors/result"

type MdxElement = Extract<Nodes, { type: "mdxJsxFlowElement" | "mdxJsxTextElement" }>

const postComponents: ReadonlySet<string> = new Set(FUMADOCS.POST_COMPONENTS)

const isData = (attribute: MdxElement["attributes"][number]): boolean =>
  fumadocsZodSchemas.textAttribute.safeParse(attribute).success || fumadocsZodSchemas.dataAttribute.safeParse(attribute).success

const elementProblems = ({ attributes, name }: MdxElement): readonly string[] => {
  const tag = `<${name ?? ""}>`

  if (name && postComponents.has(name)) {
    const isPlain = attributes.every((attribute) => isData(attribute))

    return isPlain ? [] : [`${tag} has an attribute that is code rather than text, a literal or a frontmatter field`]
  }

  return [`${tag} is not one of the components a post may use`]
}

const ownProblems = (node: Nodes): readonly string[] => {
  if (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") {
    return elementProblems(node)
  }

  if (node.type === "mdxFlowExpression" || node.type === "mdxTextExpression") {
    return ["an expression in braces runs code"]
  }

  if (node.type === "mdxjsEsm") {
    return ["an import or export statement runs code"]
  }

  const isRefusedImage = node.type === "imageReference" || (node.type === "image" && !FUMADOCS.POST_IMAGE.test(node.url))

  return isRefusedImage ? ["an image is not a file under /images/"] : []
}

const nodeProblems = (node: Nodes): readonly string[] => {
  const own = ownProblems(node).map((problem) => `line ${String(node.position?.start.line)}: ${problem}`)

  return "children" in node ? [...own, ...node.children.flatMap((child) => nodeProblems(child))] : own
}

export const postMdxProblems = (markdown: string): readonly string[] => {
  const problems = attempt(() => nodeProblems(unified().use(remarkParse).use(remarkMdx).parse(markdown)))

  return problems.ok ? problems.value : ["the MDX does not parse"]
}
