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

const attribute = ({ element, name }: { readonly element: Element; readonly name: string }): string | undefined =>
  defaultTreeAdapter.getAttrList(element).find((item) => item.name === name)?.value

const hasClass = ({ element, name }: { readonly element: Element; readonly name: string }): boolean =>
  (attribute({ element, name: "class" }) ?? "").split(WHITESPACE).includes(name)

const elementsOf = (nodes: readonly Node[]): Element[] => nodes.filter((node) => defaultTreeAdapter.isElementNode(node))

const isSkipped = (element: Element): boolean =>
  SKIPPED.has(element.tagName) ||
  attribute({ element, name: HIDDEN }) === HIDDEN_VALUE ||
  attribute({ element, name: HEADING_LINK }) !== undefined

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

const slotText = ({ context: { locale }, element }: { readonly context: Context; readonly element: Element }): string | undefined =>
  SLOT_TEXTS.flatMap(({ name, text }) => {
    const value = attribute({ element, name })

    return value === undefined ? [] : text(value, locale)
  }).at(0)

const absoluteUrl = ({ context: { pageUrl }, href }: { readonly context: Context; readonly href: string }): string =>
  new URL(href, pageUrl).href

const longestRun = (text: string): number => Math.max(0, ...Array.from(text.matchAll(BACKTICKS), ([run]) => run.length))

const inlineCode = (text: string): string => {
  const longest = longestRun(text)
  const fence = "`".repeat(longest + 1)
  const padding = " ".repeat(Math.min(longest, 1))

  return `${fence}${padding}${text}${padding}${fence}`
}

const indent = ({ prefix, text }: { readonly prefix: string; readonly text: string }): string =>
  text
    .split(LINE_SEPARATOR)
    .map((line) => `${prefix}${line}`.trimEnd())
    .join(LINE_SEPARATOR)

const descendants = ({ element, matches }: { readonly element: Element; readonly matches: (child: Element) => boolean }): Element[] =>
  elementsOf(element.childNodes).flatMap((child) => (matches(child) ? [child] : descendants({ element: child, matches })))

const inline = ({ context, node }: { readonly context: Context; readonly node: Node }): string => {
  if (defaultTreeAdapter.isTextNode(node)) {
    return node.value.replaceAll(WHITESPACE, " ")
  }

  if (!defaultTreeAdapter.isElementNode(node) || isSkipped(node)) {
    return ""
  }

  return (INLINE[node.tagName] ?? inlineDefault)(node, context)
}

const content = ({ context, element }: { readonly context: Context; readonly element: Element }): string =>
  element.childNodes
    .map((child) => inline({ context, node: child }))
    .join("")
    .replaceAll(SPACES, " ")

const inlineDefault = (element: Element, context: Context): string => {
  const children = content({ context, element })

  return slotText({ context, element }) ?? (BLOCKS.has(element.tagName) ? ` ${children} ` : children)
}

const emphasis =
  (marker: string) =>
  (element: Element, context: Context): string =>
    `${marker}${content({ context, element }).trim()}${marker}`

const INLINE: Partial<Record<string, (element: Element, context: Context) => string>> = {
  a: (element, context) => {
    const text = content({ context, element }).trim()
    const href = attribute({ element, name: "href" })

    return href === undefined || text.length === 0 || context.heading === true ? text : `[${text}](${absoluteUrl({ context, href })})`
  },

  b: emphasis("**"),
  br: () => LINE_SEPARATOR,
  code: (element) => inlineCode(textOf(element).replaceAll(WHITESPACE, " ")),
  em: emphasis("*"),
  i: emphasis("*"),

  img: (element, context) => {
    const source = attribute({ element, name: "src" })

    return source === undefined ? "" : `![${attribute({ element, name: "alt" }) ?? ""}](${absoluteUrl({ context, href: source })})`
  },

  input: (element) => (attribute({ element, name: "checked" }) === undefined ? "[ ] " : "[x] "),
  strong: emphasis("**"),
}

const codeBlock = (element: Element): string => {
  const lines = descendants({ element, matches: (child) => hasClass({ element: child, name: LINE_CLASS }) })
  const code = lines.length > 0 ? lines.map((line) => textOf(line)).join(LINE_SEPARATOR) : textOf(element).replace(TRAILING_NEWLINE, "")
  const fence = "`".repeat(Math.max(MIN_FENCE_LENGTH, longestRun(code) + 1))

  return [fence, code, fence].join(LINE_SEPARATOR)
}

const cellText = ({ cell, context }: { readonly cell: Element; readonly context: Context }): string =>
  blocksOf({ context, nodes: cell.childNodes })
    .join(" ")
    .replaceAll(WHITESPACE, " ")
    .replaceAll(TABLE_PIPE, String.raw`\|`)
    .trim()

const tableLine = (cells: readonly string[]): string => `| ${cells.join(" | ")} |`

const table = ({ context, element }: { readonly context: Context; readonly element: Element }): string => {
  const captions = descendants({ element, matches: (child) => child.tagName === "caption" }).map(
    (caption) => `**${blocksOf({ context, nodes: caption.childNodes }).join(" ").trim()}**`,
  )
  const [head = [], ...body] = descendants({ element, matches: (child) => child.tagName === "tr" }).map((row) =>
    elementsOf(row.childNodes)
      .filter((cell) => CELLS.has(cell.tagName))
      .map((cell) => cellText({ cell, context })),
  )

  return [
    ...captions,
    [tableLine(head), tableLine(head.map(() => RULE)), ...body.map((cells) => tableLine(cells))].join(LINE_SEPARATOR),
  ].join(BLOCK_SEPARATOR)
}

const list = ({ context, element }: { readonly context: Context; readonly element: Element }): string =>
  elementsOf(element.childNodes)
    .filter((item) => item.tagName === "li")
    .map((item, index) => {
      const marker = element.tagName === "ol" ? `${String(index + 1)}. ` : BULLET
      const [first = "", ...rest] = blocksOf({ context, nodes: item.childNodes })

      return [`${marker}${first}`, ...rest.map((text) => indent({ prefix: LIST_INDENT, text }))].join(LINE_SEPARATOR)
    })
    .join(LINE_SEPARATOR)

const BLOCK: Partial<Record<string, (element: Element, context: Context) => string[]>> = {
  blockquote: (element, context) => [
    indent({ prefix: QUOTE_PREFIX, text: blocksOf({ context, nodes: element.childNodes }).join(BLOCK_SEPARATOR) }),
  ],

  figure: (element) => [codeBlock(element)],
  hr: () => [RULE],
  ol: (element, context) => [list({ context, element })],
  p: (element, context) => [inline({ context, node: element }).trim()],
  pre: (element) => [codeBlock(element)],
  summary: (element, context) => [`**${inline({ context, node: element }).trim()}**`],
  table: (element, context) => [table({ context, element })],
  ul: (element, context) => [list({ context, element })],
}

const block = ({ context, element }: { readonly context: Context; readonly element: Element }): string[] => {
  const level = HEADING.exec(element.tagName)?.groups?.["level"]

  if (level !== undefined) {
    return [`${"#".repeat(Number(level))} ${inline({ context: { ...context, heading: true }, node: element }).trim()}`]
  }

  return (BLOCK[element.tagName] ?? ((container) => blocksOf({ context, nodes: container.childNodes })))(element, context)
}

const isCard = (node: Node): boolean =>
  defaultTreeAdapter.isElementNode(node) && node.tagName === "a" && elementsOf(node.childNodes).some((child) => BLOCKS.has(child.tagName))

const blocksOf = ({ context, nodes }: { readonly context: Context; readonly nodes: readonly Node[] }): string[] => {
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
      blocks.push(...block({ context, element: node }).filter((text) => text.length > 0))
    } else if (isCard(node)) {
      flush()
      phrase = inline({ context, node })
      flush()
    } else {
      phrase += inline({ context, node })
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
  const body = parts.find((part) => hasClass({ element: part, name: BODY_CLASS }))

  if (title === undefined || description?.tagName !== "p" || body === undefined) {
    throw new Error(`${url} has no docs article with a title, a description and a body`)
  }

  const heading = inline({ context, node: title }).trim()
  const summary = inline({ context, node: description }).trim()
  const blocks = [`# ${heading}`, summary, ...blocksOf({ context, nodes: body.childNodes })]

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
