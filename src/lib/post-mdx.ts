import { createClientOnlyFn } from "@tanstack/react-start"
import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import { unified } from "unified"
import { Document, Scalar, isMap, isScalar, parseDocument } from "yaml"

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

export const isValidMdx = (markdown: string): boolean => parseBlocks(markdown).isValid
