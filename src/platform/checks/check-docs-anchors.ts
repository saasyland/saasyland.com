import { createHeadingIds } from "fumadocs-core/mdx-plugins/remark-heading.runtime"
import { readFileSync } from "node:fs"
import { join, posix } from "node:path"
import process from "node:process"

import { codeBlocksOf, reportedStatus, trackedFiles } from "~/src/platform/docs-checks"
import { runProgram } from "~/src/platform/executables"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { decodeUri } from "~/src/lib/decode-uri"
import { codeUnitOrder } from "~/src/lib/sort-order"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export interface AnchorLink {
  readonly anchor: string
  readonly href: string
  readonly line: number
  readonly page: string
}

interface Line {
  readonly line: number
  readonly text: string
}

const DOCS_FOLDER = `content${ROUTES.DOCS.INDEX}`
const MDX = ".mdx"
const MARKDOWN = ".md"
const JSON_FILE = ".json"
const INDEX_PAGE = "index"
const HASH = "#"
const STEP_TAG = "[step]"
const CUSTOM_ID_START = "[#"
const CUSTOM_ID_END = "]"
const FRONTMATTER_FENCE = "---"

const ANCHOR_SOURCE = /^content\/(?:docs|blog|changelog)\/.+\.mdx$|^messages\/.+\.json$|\.md$/u
const SAME_PAGE_SOURCE = /^content\/(?:docs|blog)\//u
const INLINE_CODE = /`[^`\n]*`/gu
const SITE_LINK = new RegExp(
  String.raw`(?<=\]\(|href="|")(?:${RegExp.escape(APP_URL)})?${RegExp.escape(ROUTES.DOCS.INDEX)}(?:\/[\w.-]+)*#[^)"\s\\]+`,
  "gu",
)
const SAME_PAGE_LINK = /(?<=\]\()#[^)\s]+/gu
const LINK_TARGET = /(?<=\]\()[^)\s]+/gu
const HEADING = /^#{1,6}[ \t]+/u
const STEP = /^\d+\.\s/u
const LINK_DESTINATION = /\]\([^)]*\)/gu

const localeOf = (file: string): SupportedLocale =>
  I18N.SUPPORTED_LOCALES.find((locale) => file.endsWith(`.${locale}${MDX}`) || file.includes(`/${locale}/`)) ?? I18N.DEFAULT_LOCALE

const withoutInlineCode = (text: string): string => text.replaceAll(INLINE_CODE, (code) => " ".repeat(code.length))

const withoutFrontmatter = (source: string): string => {
  const closing = `\n${FRONTMATTER_FENCE}\n`

  if (!source.startsWith(`${FRONTMATTER_FENCE}\n`)) {
    return source
  }

  const head = source.slice(0, source.indexOf(closing, FRONTMATTER_FENCE.length) + closing.length)

  return `${head.replaceAll(/[^\n]/gu, "")}${source.slice(head.length)}`
}

export const docsPageOf = ({
  href,
  locale,
  pages,
}: {
  href: string
  locale: SupportedLocale
  pages: ReadonlyMap<string, unknown>
}): string => {
  const path = href.slice(href.indexOf(ROUTES.DOCS.INDEX) + ROUTES.DOCS.INDEX.length, href.indexOf(HASH))
  const candidates = [
    ...(path.length > 0 ? [`${DOCS_FOLDER}${path}.${locale}${MDX}`] : []),
    `${DOCS_FOLDER}${path}/${INDEX_PAGE}.${locale}${MDX}`,
  ]

  return candidates.find((page) => pages.has(page)) ?? ""
}

const anchorOf = (href: string): string => decodeUri(href.slice(href.indexOf(HASH) + HASH.length))

const siteLinks = ({ file, line, pages, text }: Line & { file: string; pages: ReadonlyMap<string, unknown> }): AnchorLink[] =>
  [...text.matchAll(SITE_LINK)].map(([href]) => ({
    anchor: anchorOf(href),
    href,
    line,
    page: docsPageOf({ href, locale: localeOf(file), pages }),
  }))

const samePageLinks = ({ file, line, text }: Line & { file: string }): AnchorLink[] => {
  if (!SAME_PAGE_SOURCE.test(file)) {
    return []
  }

  return [...text.matchAll(SAME_PAGE_LINK)].map(([href]) => ({ anchor: anchorOf(href), href, line, page: file }))
}

const isDocsFileLink = (href: string): boolean => href.includes(`${DOCS_FOLDER}/`) && href.includes(`${MDX}${HASH}`)

const repositoryLinks = ({ file, line, text }: Line & { file: string }): AnchorLink[] => {
  if (!file.endsWith(MARKDOWN)) {
    return []
  }

  return [...text.matchAll(LINK_TARGET)]
    .map(([href]) => href)
    .filter((href) => isDocsFileLink(href))
    .map((href) => ({ anchor: anchorOf(href), href, line, page: posix.join(posix.dirname(file), href.slice(0, href.indexOf(HASH))) }))
}

const linksOnLine = (line: Line & { file: string; pages: ReadonlyMap<string, unknown> }): AnchorLink[] => [
  ...siteLinks(line),
  ...samePageLinks(line),
  ...repositoryLinks(line),
]

const linesOf = ({ file, source }: { readonly file: string; readonly source: string }): Line[] => {
  if (file.endsWith(JSON_FILE)) {
    return source.split("\n").map((text, index) => ({ line: index + 1, text }))
  }

  return codeBlocksOf(source).prose.map(({ line, text }) => ({ line, text: withoutInlineCode(text) }))
}

export const anchorLinksOf = ({
  file,
  pages,
  source,
}: {
  file: string
  pages: ReadonlyMap<string, unknown>
  source: string
}): AnchorLink[] => linesOf({ file, source }).flatMap((line) => linksOnLine({ ...line, file, pages }))

interface Heading {
  readonly custom: boolean
  readonly text: string
}

const flattened = (text: string): string => text.replaceAll(LINK_DESTINATION, "").replaceAll("[", "").replaceAll("`", "")

const stepText = (text: string): string => {
  const [stepNumber = ""] = STEP.exec(text) ?? []

  if (stepNumber.length > 0) {
    return text.slice(stepNumber.length)
  }

  return text.replace(STEP_TAG, "")
}

const headingOf = ({ steps, text }: { readonly steps: boolean; readonly text: string }): Heading => {
  const content = (steps ? stepText(text) : text).trim()

  if (content.includes(CUSTOM_ID_START) && content.endsWith(CUSTOM_ID_END)) {
    return { custom: true, text: content.slice(content.indexOf(CUSTOM_ID_START) + CUSTOM_ID_START.length, -CUSTOM_ID_END.length) }
  }

  return { custom: false, text: flattened(content).trim() }
}

export const headingIdsOf = ({ source, steps }: { source: string; steps: boolean }): Set<string> => {
  const headings = codeBlocksOf(withoutFrontmatter(source))
    .prose.filter(({ text }) => HEADING.test(text))
    .map(({ text }) => headingOf({ steps, text: text.replace(HEADING, "") }))
  const ids = createHeadingIds((_page, slug) =>
    headings.map(({ custom, text }) => {
      const slugged = slug([text])

      return custom ? text : slugged
    }),
  )

  return new Set(ids({}))
}

const NO_HEADINGS: ReadonlySet<string> = new Set()

export const anchorProblems = ({
  file,
  headings,
  source,
}: {
  file: string
  headings: ReadonlyMap<string, ReadonlySet<string>>
  source: string
}): string[] =>
  anchorLinksOf({ file, pages: headings, source }).flatMap(({ anchor, href, line, page }) => {
    const ids = headings.get(page) ?? NO_HEADINGS

    if (!headings.has(page)) {
      return [`${file}:${String(line)} links to ${href}, which has no docs page in ${localeOf(file)}`]
    }

    return ids.has(anchor) ? [] : [`${file}:${String(line)} links to ${href}, but ${page} has no heading or [#id] named ${anchor}`]
  })

export const isAnchorSource = (file: string): boolean => ANCHOR_SOURCE.test(file)

export const docsAnchorProblems = (root: string): string[] => {
  const sources = trackedFiles(root)
    .filter((file) => isAnchorSource(file))
    .toSorted(codeUnitOrder)
    .map((file) => ({ file, source: readFileSync(join(root, file), "utf8") }))
  const headings = new Map(
    sources
      .filter(({ file }) => SAME_PAGE_SOURCE.test(file))
      .map(({ file, source }) => [file, headingIdsOf({ source, steps: file.startsWith(`${DOCS_FOLDER}/`) })] as const),
  )

  return sources.flatMap(({ file, source }) => anchorProblems({ file, headings, source }))
}

export const PASSED = "✅ Every link to a docs page with an anchor names a heading of that page in its locale."

export const checkDocsAnchors = (root = process.cwd()): void => {
  process.exitCode = reportedStatus({ passed: PASSED, problems: docsAnchorProblems(root) })
}

await runProgram({ main: checkDocsAnchors, meta: import.meta })
