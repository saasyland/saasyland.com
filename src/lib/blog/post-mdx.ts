import { createClientOnlyFn } from "@tanstack/react-start"
import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import { unified } from "unified"
import { Document, Scalar, isMap, isScalar, parseDocument } from "yaml"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { FORMAT_OPTIONS } from "~/src/modules/_core/constants/format"

import { type Result, attempt } from "~/src/lib/errors/result"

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
  `${CHANGELOG_DIRECTORY}/${number}.${locale}${MDX_EXTENSION}`

export const splitPost = (source: string): { readonly body: string; readonly frontmatter: string } => ({
  body: source.replace(FRONTMATTER, "").replace(LEADING_NEWLINES, ""),
  frontmatter: FRONTMATTER.exec(source)?.groups?.["yaml"] ?? "",
})

const isEmpty = (value: FrontmatterValue): boolean => (value ?? "") === "" || (Array.isArray(value) && value.length === 0)

const writeField = ({
  document,
  field: [key, value],
  isQuoted,
}: {
  readonly document: Document
  readonly field: readonly [key: string, value: FrontmatterValue]
  readonly isQuoted: boolean
}): void => {
  if (isEmpty(value)) {
    document.delete(key)

    return
  }

  const written = document.get(key, true)
  if (isScalar(written) && !Array.isArray(value)) {
    written.value = value

    return
  }

  const created = document.createNode(value)
  if (isScalar(created) && isQuoted) {
    created.type = Scalar.QUOTE_DOUBLE
  }

  document.set(key, created)
}

export const writeFrontmatter = ({
  fields,
  frontmatter,
  quoted,
}: {
  readonly fields: Readonly<Record<string, FrontmatterValue>>
  readonly frontmatter: string
  readonly quoted: readonly string[]
}): string => {
  const parsed = parseDocument(frontmatter)
  if (frontmatter !== "" && !isMap(parsed.contents)) {
    return frontmatter
  }

  const quotedKeys = new Set(quoted)
  const document: Document = isMap(parsed.contents) ? parsed : new Document({})
  for (const field of Object.entries(fields)) {
    const [key] = field
    writeField({ document, field, isQuoted: quotedKeys.has(key) })
  }

  return document.toString()
}

export const joinPost = ({ body, frontmatter }: { readonly body: string; readonly frontmatter: string }): string =>
  `---\n${frontmatter}---\n\n${body}`

const parseBlocks = (markdown: string): Result<readonly string[]> =>
  attempt(() => {
    const { children } = unified().use(remarkParse).use(remarkMdx).parse(markdown)

    return children.map(({ position }) => markdown.slice(position?.start.offset, position?.end.offset))
  })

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

  if (originalBlocks.ok && normalizedBlocks.ok && editedBlocks.ok && originalBlocks.value.length === normalizedBlocks.value.length) {
    const sources = originalBlocks.value.map((source, position) => ({ position, source }))
    const sourcesByBlock = Map.groupBy(sources, ({ position }) => normalizedBlocks.value[position])
    let next = 0
    const merged = editedBlocks.value.map((block) => {
      const kept = sourcesByBlock.get(block)?.find(({ position }) => position >= next)

      if (kept) {
        next = kept.position + 1

        return kept.source
      }

      return block
    })

    return `${merged.join(BLOCK_SEPARATOR)}\n`
  }

  return edited
}

export const formatPost = createClientOnlyFn(async (source: string): Promise<string> => {
  const [{ format }, markdown, yaml] = await Promise.all([
    import("prettier/standalone"),
    import("prettier/plugins/markdown"),
    import("prettier/plugins/yaml"),
  ])

  return format(source, { ...POST_FORMAT_OPTIONS, plugins: [markdown, yaml] })
})
