import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { type DefaultTreeAdapterTypes, defaultTreeAdapter, parseFragment } from "parse5"

import { DOCS_MARKDOWN_EXTENSION } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { TIER_HOURS_FORMAT, TIER_PRICE_SLOT, priceInHours, tierPriceFormat } from "~/src/modules/license/license.pricing"

import { TIER_PRICES } from "~/src/data/license"

import { docsMarkdownPath } from "~/src/lib/docs-markdown-path"
import type { PageHead } from "~/src/lib/page-head"

import { ROUTES } from "~/src/routes"

type Node = DefaultTreeAdapterTypes.ChildNode

type Element = DefaultTreeAdapterTypes.Element

interface Context {
  readonly heading?: boolean
  readonly locale: SupportedLocale
  readonly pageUrl: string
}

export interface DocsMarkdownPage {
  readonly description: string
  readonly markdown: string
  readonly title: string
  readonly url: string
}

const BLOCK_SEPARATOR = "\n\n"
const LINE_SEPARATOR = "\n"
const LIST_INDENT = "  "
const QUOTE_PREFIX = "> "
const BULLET = "- "
const RULE = "---"
const MIN_FENCE_LENGTH = 3
const DOCS_ARTICLE = /<article\b[^>]*\bid="nd-page"[\s\S]*?<\/article>/u
const WHITESPACE = /\s+/gu
const SPACES = / {2,}/gu
const TABLE_PIPE = /\|/gu
const BACKTICKS = /`+/gu
const TRAILING_NEWLINE = /\n$/u
const TITLE_LINE = /^# (?<title>.+)$/mu
const HEADING = /^h(?<level>[1-6])$/u
const SKIPPED = new Set(["button", "nav", "script", "style", "svg", "template"])
const CELLS = new Set(["td", "th"])
const BLOCKS = new Set([
  "blockquote",
  "details",
  "div",
  "figure",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "ol",
  "p",
  "pre",
  "section",
  "summary",
  "table",
  "ul",
])
const BODY_CLASS = "prose"
const LINE_CLASS = "line"
const HEADING_LINK = "data-heading-link"
const HIDDEN = "aria-hidden"
const HIDDEN_VALUE = "true"

const attribute = (element: Element, name: string): string | undefined =>
  defaultTreeAdapter.getAttrList(element).find((item) => item.name === name)?.value

const hasClass = (element: Element, name: string): boolean => (attribute(element, "class") ?? "").split(WHITESPACE).includes(name)

const elementsOf = (nodes: readonly Node[]): Element[] => nodes.filter((node) => defaultTreeAdapter.isElementNode(node))

const isSkipped = (element: Element): boolean =>
  SKIPPED.has(element.tagName) || attribute(element, HIDDEN) === HIDDEN_VALUE || attribute(element, HEADING_LINK) !== undefined

const textOf = (node: Node): string => {
  if (defaultTreeAdapter.isTextNode(node)) {
    return node.value
  }

  return defaultTreeAdapter.isElementNode(node) ? node.childNodes.map((child) => textOf(child)).join("") : ""
}

interface SlotText {
  readonly name: string
  readonly text: (value: string, locale: SupportedLocale) => readonly string[]
}

const SLOT_TEXTS: readonly SlotText[] = [
  {
    name: TIER_PRICE_SLOT.PRICE,

    text: (value, locale) =>
      LICENSE_TIERS.filter((tier) => tier === value).map((tier) =>
        new Intl.NumberFormat(locale, tierPriceFormat(DEFAULT_CURRENCY_CODE)).format(TIER_PRICES[tier]),
      ),
  },
  {
    name: TIER_PRICE_SLOT.HOURS,

    text: (value, locale) =>
      LICENSE_TIERS.filter((tier) => tier === value).map((tier) =>
        new Intl.NumberFormat(locale, TIER_HOURS_FORMAT).format(priceInHours(TIER_PRICES[tier])),
      ),
  },
]

const slotText = (element: Element, { locale }: Context): string | undefined =>
  SLOT_TEXTS.flatMap(({ name, text }) => {
    const value = attribute(element, name)

    return value === undefined ? [] : text(value, locale)
  }).at(0)

const absoluteUrl = (href: string, { pageUrl }: Context): string => new URL(href, pageUrl).href

const longestRun = (text: string): number => Math.max(0, ...Array.from(text.matchAll(BACKTICKS), ([run]) => run.length))

const inlineCode = (text: string): string => {
  const longest = longestRun(text)
  const fence = "`".repeat(longest + 1)
  const padding = " ".repeat(Math.min(longest, 1))

  return `${fence}${padding}${text}${padding}${fence}`
}

const indent = (text: string, prefix: string): string =>
  text
    .split(LINE_SEPARATOR)
    .map((line) => `${prefix}${line}`.trimEnd())
    .join(LINE_SEPARATOR)

const descendants = (element: Element, matches: (child: Element) => boolean): Element[] =>
  elementsOf(element.childNodes).flatMap((child) => (matches(child) ? [child] : descendants(child, matches)))

const inline = (node: Node, context: Context): string => {
  if (defaultTreeAdapter.isTextNode(node)) {
    return node.value.replaceAll(WHITESPACE, " ")
  }

  if (!defaultTreeAdapter.isElementNode(node) || isSkipped(node)) {
    return ""
  }

  return (INLINE[node.tagName] ?? inlineDefault)(node, context)
}

const content = (element: Element, context: Context): string =>
  element.childNodes
    .map((child) => inline(child, context))
    .join("")
    .replaceAll(SPACES, " ")

const inlineDefault = (element: Element, context: Context): string => {
  const children = content(element, context)

  return slotText(element, context) ?? (BLOCKS.has(element.tagName) ? ` ${children} ` : children)
}

const emphasis =
  (marker: string) =>
  (element: Element, context: Context): string =>
    `${marker}${content(element, context).trim()}${marker}`

const INLINE: Partial<Record<string, (element: Element, context: Context) => string>> = {
  a: (element, context) => {
    const text = content(element, context).trim()
    const href = attribute(element, "href")

    return href === undefined || text.length === 0 || context.heading === true ? text : `[${text}](${absoluteUrl(href, context)})`
  },

  b: emphasis("**"),
  br: () => LINE_SEPARATOR,
  code: (element) => inlineCode(textOf(element).replaceAll(WHITESPACE, " ")),
  em: emphasis("*"),
  i: emphasis("*"),

  img: (element, context) => {
    const source = attribute(element, "src")

    return source === undefined ? "" : `![${attribute(element, "alt") ?? ""}](${absoluteUrl(source, context)})`
  },

  input: (element) => (attribute(element, "checked") === undefined ? "[ ] " : "[x] "),
  strong: emphasis("**"),
}

const codeBlock = (element: Element): string => {
  const lines = descendants(element, (child) => hasClass(child, LINE_CLASS))
  const code = lines.length > 0 ? lines.map((line) => textOf(line)).join(LINE_SEPARATOR) : textOf(element).replace(TRAILING_NEWLINE, "")
  const fence = "`".repeat(Math.max(MIN_FENCE_LENGTH, longestRun(code) + 1))

  return [fence, code, fence].join(LINE_SEPARATOR)
}

const cellText = (cell: Element, context: Context): string =>
  blocksOf(cell.childNodes, context)
    .join(" ")
    .replaceAll(WHITESPACE, " ")
    .replaceAll(TABLE_PIPE, String.raw`\|`)
    .trim()

const tableLine = (cells: readonly string[]): string => `| ${cells.join(" | ")} |`

const table = (element: Element, context: Context): string => {
  const captions = descendants(element, (child) => child.tagName === "caption").map(
    (caption) => `**${blocksOf(caption.childNodes, context).join(" ").trim()}**`,
  )
  const [head = [], ...body] = descendants(element, (child) => child.tagName === "tr").map((row) =>
    elementsOf(row.childNodes)
      .filter((cell) => CELLS.has(cell.tagName))
      .map((cell) => cellText(cell, context)),
  )

  return [
    ...captions,
    [tableLine(head), tableLine(head.map(() => RULE)), ...body.map((cells) => tableLine(cells))].join(LINE_SEPARATOR),
  ].join(BLOCK_SEPARATOR)
}

const list = (element: Element, context: Context): string =>
  elementsOf(element.childNodes)
    .filter((item) => item.tagName === "li")
    .map((item, index) => {
      const marker = element.tagName === "ol" ? `${String(index + 1)}. ` : BULLET
      const [first = "", ...rest] = blocksOf(item.childNodes, context)

      return [`${marker}${first}`, ...rest.map((text) => indent(text, LIST_INDENT))].join(LINE_SEPARATOR)
    })
    .join(LINE_SEPARATOR)

const BLOCK: Partial<Record<string, (element: Element, context: Context) => string[]>> = {
  blockquote: (element, context) => [indent(blocksOf(element.childNodes, context).join(BLOCK_SEPARATOR), QUOTE_PREFIX)],
  figure: (element) => [codeBlock(element)],
  hr: () => [RULE],
  ol: (element, context) => [list(element, context)],
  p: (element, context) => [inline(element, context).trim()],
  pre: (element) => [codeBlock(element)],
  summary: (element, context) => [`**${inline(element, context).trim()}**`],
  table: (element, context) => [table(element, context)],
  ul: (element, context) => [list(element, context)],
}

const block = (element: Element, context: Context): string[] => {
  const level = HEADING.exec(element.tagName)?.groups?.["level"]

  if (level !== undefined) {
    return [`${"#".repeat(Number(level))} ${inline(element, { ...context, heading: true }).trim()}`]
  }

  return (BLOCK[element.tagName] ?? ((container) => blocksOf(container.childNodes, context)))(element, context)
}

const isCard = (node: Node): boolean =>
  defaultTreeAdapter.isElementNode(node) && node.tagName === "a" && elementsOf(node.childNodes).some((child) => BLOCKS.has(child.tagName))

const blocksOf = (nodes: readonly Node[], context: Context): string[] => {
  const blocks: string[] = []
  let phrase = ""
  const flush = (): void => {
    const text = phrase.trim()
    if (text.length > 0) {
      blocks.push(text)
    }

    phrase = ""
  }

  for (const node of nodes) {
    if (defaultTreeAdapter.isElementNode(node) && BLOCKS.has(node.tagName) && !isSkipped(node)) {
      flush()
      blocks.push(...block(node, context).filter((text) => text.length > 0))
    } else if (isCard(node)) {
      flush()
      phrase = inline(node, context)
      flush()
    } else {
      phrase += inline(node, context)
    }
  }

  flush()

  return blocks
}

export const docsMarkdown = ({
  html,
  locale,
  origin,
  pathname,
}: {
  readonly html: string
  readonly locale: SupportedLocale
  readonly origin: string
  readonly pathname: string
}): DocsMarkdownPage => {
  const url = `${origin}${localizePathname({ locale, pathname })}`
  const context = { locale, pageUrl: url }
  const [article] = elementsOf(parseFragment(DOCS_ARTICLE.exec(html)?.[0] ?? "").childNodes)
  const parts = elementsOf(article?.childNodes ?? [])
  const titleIndex = parts.findIndex((part) => part.tagName === "h1")
  const title = parts[titleIndex]
  const description = parts[titleIndex + 1]
  const body = parts.find((part) => hasClass(part, BODY_CLASS))

  if (title === undefined || description?.tagName !== "p" || body === undefined) {
    throw new Error(`${url} has no docs article with a title, a description and a body`)
  }

  const heading = inline(title, context).trim()
  const summary = inline(description, context).trim()
  const blocks = [`# ${heading}`, summary, ...blocksOf(body.childNodes, context)]

  return {
    description: summary,
    markdown: `${blocks.join(BLOCK_SEPARATOR)}${LINE_SEPARATOR}`,
    title: heading,
    url,
  }
}

export const llmsFullText = (pages: readonly DocsMarkdownPage[]): string =>
  pages.map(({ markdown, url }) => markdown.replace(TITLE_LINE, `# $<title> (${url})`)).join(LINE_SEPARATOR)

export const llmsText = ({ curated, pages }: { readonly curated: string; readonly pages: readonly DocsMarkdownPage[] }): string =>
  `${[
    curated.trimEnd(),
    "## Docs as Markdown",
    "Every docs page below is a Markdown file, and llms-full.txt holds them all in one.",
    pages.map(({ description, title, url }) => `- [${title}](${url}${DOCS_MARKDOWN_EXTENSION}): ${description}`).join(LINE_SEPARATOR),
  ].join(BLOCK_SEPARATOR)}${LINE_SEPARATOR}`

const INDEX_HTML = "index.html"
const DOCS_SECTION = new RegExp(`^${ROUTES.DOCS.INDEX}/(?<section>[^/]+)`, "u")

const isArchivePage = (pathname: string): boolean => pathname.startsWith(`${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/`)

export const writeDocsMarkdown = async ({
  directory,
  origin,
  pages,
}: {
  readonly directory: string
  readonly origin: string
  readonly pages: readonly Pick<PageHead, "canonical" | "lang">[]
}): Promise<void> => {
  const docs = pages.flatMap(({ canonical, lang }) => {
    const { pathname: path } = new URL(canonical)
    const pathname = deLocalizePathname(path)

    return pathname.startsWith(ROUTES.DOCS.INDEX) ? [{ lang, path, pathname }] : []
  })
  const written = await Promise.all(
    docs.map(async ({ lang, path, pathname }) => {
      const page = docsMarkdown({ html: await readFile(join(directory, path, INDEX_HTML), "utf8"), locale: lang, origin, pathname })
      const target = join(directory, docsMarkdownPath({ locale: lang, pathname }))

      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, page.markdown)

      return { lang, page, pathname }
    }),
  )
  const english = written
    .filter(({ lang, pathname }) => lang === I18N.DEFAULT_LOCALE && !isArchivePage(pathname))
    .toSorted((first, second) => first.pathname.localeCompare(second.pathname))
  const sections = Map.groupBy(
    english.flatMap(({ page, pathname }) => {
      const section = DOCS_SECTION.exec(pathname)?.groups?.["section"]

      return section === undefined ? [] : [{ page, section }]
    }),
    ({ section }) => section,
  )
  const curated = await readFile(join(directory, ROUTES.LLMS_TXT), "utf8")
  const englishPages = english.map(({ page }) => page)

  await Promise.all([
    writeFile(join(directory, ROUTES.LLMS_TXT), llmsText({ curated, pages: englishPages })),
    writeFile(join(directory, ROUTES.LLMS_FULL_TXT), llmsFullText(englishPages)),
    ...Array.from(sections, ([section, entries]) =>
      writeFile(join(directory, ROUTES.DOCS.INDEX, section, ROUTES.LLMS_FULL_TXT), llmsFullText(entries.map(({ page }) => page))),
    ),
  ])
}
