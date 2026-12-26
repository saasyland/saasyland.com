import { readFileSync, statSync } from "node:fs"
import { join, posix } from "node:path"
import { brotliCompressSync, constants } from "node:zlib"
import { type DefaultTreeAdapterTypes, defaultTreeAdapter, html as htmlSpec, parse } from "parse5"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { MESSAGES_QUERY_KEY } from "~/src/integrations/use-intl/i18n.constants"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { BYTES_PER_KILOBYTE } from "~/src/modules/_core/constants/file-size"
import {
  BUDGET_BROTLI_QUALITY,
  PAGE_BUDGETS,
  PAGE_KIND,
  PAGE_ROUTE_MATCH,
  type PageBudget,
  type PageKind,
  type PageRouteMatch,
} from "~/src/modules/_core/constants/performance"
import { BUILD_FILES_PATH_PREFIX } from "~/src/modules/_core/constants/static-files"

import { BLOG_ARCHIVE } from "~/src/data/blog"

import { listPrerenderedPages } from "~/src/lib/build/build-output"
import { isUnderPath } from "~/src/lib/navigation/under-path"

import { ROUTES } from "~/src/routes"

const SCRIPT_PATH = new RegExp(String.raw`${BUILD_FILES_PATH_PREFIX}[^"'\s)]+\.js`, "gu")
const ROUTER_STATE = "$_TSR.router="
const MESSAGE_QUERY = `["${MESSAGES_QUERY_KEY}",`
const PATH_SEPARATOR = "/"
const SHARE = new Intl.NumberFormat(I18N.DEFAULT_LOCALE, { style: "percent" })
const SCRIPT_TAG: string = htmlSpec.TAG_NAMES.SCRIPT
const UNRENDERED: ReadonlySet<string> = new Set([SCRIPT_TAG, htmlSpec.TAG_NAMES.STYLE])

type ParentNode = DefaultTreeAdapterTypes.ParentNode
type Element = DefaultTreeAdapterTypes.Element

interface PageKindRoute {
  readonly kind: PageKind
  readonly match: PageRouteMatch
  readonly route: string
}

const PAGE_KIND_ROUTES: readonly PageKindRoute[] = [
  { kind: PAGE_KIND.CHANGELOG, match: PAGE_ROUTE_MATCH.UNDER, route: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX },
  { kind: PAGE_KIND.DOCS, match: PAGE_ROUTE_MATCH.UNDER, route: ROUTES.DOCS.INDEX },
  { kind: PAGE_KIND.BLOG_INDEX, match: PAGE_ROUTE_MATCH.EXACT, route: ROUTES.BLOG.INDEX },
  { kind: PAGE_KIND.BLOG_INDEX, match: PAGE_ROUTE_MATCH.UNDER, route: `${ROUTES.BLOG.INDEX}/${BLOG_ARCHIVE.PAGE_SEGMENT}` },
  { kind: PAGE_KIND.BLOG_POST, match: PAGE_ROUTE_MATCH.UNDER, route: ROUTES.BLOG.INDEX },
  { kind: PAGE_KIND.FEATURES, match: PAGE_ROUTE_MATCH.EXACT, route: ROUTES.FEATURES },
  { kind: PAGE_KIND.HOME, match: PAGE_ROUTE_MATCH.EXACT, route: ROUTES.HOME },
]

export interface PageMeasures {
  readonly brotliKilobytes: number
  readonly elements: number
  readonly messageQueries: number
  readonly routerStateKilobytes: number
  readonly scriptKilobytes: number
}

export interface PageBudgetReport {
  readonly heaviest: ReadonlyMap<PageKind, PageMeasures>
  readonly pages: number
}

interface MeasureUsage {
  readonly measure: keyof PageMeasures
  readonly share: number
}

const kilobytes = (bytes: number): number => bytes / BYTES_PER_KILOBYTE

export const brotliBytesOf = (content: Buffer): number =>
  brotliCompressSync(content, { params: { [constants.BROTLI_PARAM_QUALITY]: BUDGET_BROTLI_QUALITY } }).length

interface RouteCandidate {
  readonly pathname: string
  readonly route: string
}

const ROUTE_MATCHERS: Readonly<Record<PageRouteMatch, (candidate: RouteCandidate) => boolean>> = {
  EXACT: ({ pathname, route }) => pathname === route,
  UNDER: ({ pathname, route }) => isUnderPath({ parent: route, path: pathname }),
}

export const pageKindOf = (page: string): PageKind => {
  const pathname = deLocalizePathname(posix.join(PATH_SEPARATOR, posix.dirname(page)))

  return PAGE_KIND_ROUTES.find(({ match, route }) => ROUTE_MATCHERS[match]({ pathname, route }))?.kind ?? PAGE_KIND.PAGE
}

const childElements = (node: ParentNode): Element[] =>
  defaultTreeAdapter.getChildNodes(node).filter((child) => defaultTreeAdapter.isElementNode(child))

const elementsUnder = (node: ParentNode): Element[] => {
  const elements = childElements(node)
  for (const element of elements) {
    elements.push(...childElements(element))
  }

  return elements
}

const textOf = (element: Element): string =>
  defaultTreeAdapter
    .getChildNodes(element)
    .filter((child) => defaultTreeAdapter.isTextNode(child))
    .map((text) => text.value)
    .join("")

const scriptPathsIn = (text: string): string[] => [...text.matchAll(SCRIPT_PATH)].map(([path]) => path)

export const measurePage = ({
  html,
  scriptBytes,
}: {
  readonly html: Buffer
  readonly scriptBytes: (path: string) => number
}): PageMeasures => {
  const elements = elementsUnder(parse(html.toString("utf8")))
  const scripts = elements.filter(({ tagName }) => tagName === SCRIPT_TAG).map((script) => textOf(script))
  const routerState = scripts.find((script) => script.includes(ROUTER_STATE)) ?? ""
  const named = [...elements.flatMap(({ attrs }) => attrs.map(({ value }) => value)), ...scripts].flatMap((text) => scriptPathsIn(text))
  let scriptTotal = 0

  for (const path of new Set(named)) {
    scriptTotal += scriptBytes(path)
  }

  return {
    brotliKilobytes: kilobytes(brotliBytesOf(html)),
    elements: elements.filter(({ tagName }) => !UNRENDERED.has(tagName)).length,
    messageQueries: routerState.split(MESSAGE_QUERY).length - 1,
    routerStateKilobytes: kilobytes(Buffer.byteLength(routerState)),
    scriptKilobytes: kilobytes(scriptTotal),
  }
}

const MEASURES: readonly (keyof PageMeasures)[] = [
  "brotliKilobytes",
  "elements",
  "messageQueries",
  "routerStateKilobytes",
  "scriptKilobytes",
]

const overBudget = ({ budget, measures }: { readonly budget: PageBudget; readonly measures: PageMeasures }): string[] =>
  MEASURES.filter((measure) => measures[measure] > budget[measure]).map(
    (measure) => `${measure} ${Number(measures[measure].toFixed(1))} > ${budget[measure]}`,
  )

const heavier = ({ current, next }: { readonly current: PageMeasures; readonly next: PageMeasures }): PageMeasures => ({
  brotliKilobytes: Math.max(current.brotliKilobytes, next.brotliKilobytes),
  elements: Math.max(current.elements, next.elements),
  messageQueries: Math.max(current.messageQueries, next.messageQueries),
  routerStateKilobytes: Math.max(current.routerStateKilobytes, next.routerStateKilobytes),
  scriptKilobytes: Math.max(current.scriptKilobytes, next.scriptKilobytes),
})

const readScriptSizes = (client: string): ((path: string) => number) => {
  const sizes = new Map<string, number>()

  return (path) => {
    const size = sizes.get(path) ?? statSync(join(client, path)).size
    sizes.set(path, size)

    return size
  }
}

export const verifyPageBudgets = (client: string): PageBudgetReport => {
  const scriptBytes = readScriptSizes(client)
  const heaviest = new Map<PageKind, PageMeasures>()

  const pages = listPrerenderedPages(client).map((page) => {
    const kind = pageKindOf(page)
    const measures = measurePage({ html: readFileSync(join(client, page)), scriptBytes })
    heaviest.set(kind, heavier({ current: heaviest.get(kind) ?? measures, next: measures }))

    return { kind, over: overBudget({ budget: PAGE_BUDGETS[kind], measures }).join(", "), page }
  })

  const problems = pages
    .filter(({ over }) => over !== "")
    .map(({ kind, over, page }) => `${page} (PAGE_BUDGETS.${kind}): ${over}`)
    .join("; ")

  if (problems !== "") {
    throw new Error(`Prerendered pages over their performance budget: ${problems}`)
  }

  return { heaviest, pages: pages.length }
}

const highestUsage = ({ budget, measures }: { readonly budget: PageBudget; readonly measures: PageMeasures }): MeasureUsage[] =>
  MEASURES.map((measure) => ({ measure, share: measures[measure] / budget[measure] }))
    .toSorted((first, second) => second.share - first.share)
    .slice(0, 1)

export const describeBudgets = ({ heaviest }: PageBudgetReport): string =>
  [...heaviest]
    .flatMap(([kind, measures]) =>
      highestUsage({ budget: PAGE_BUDGETS[kind], measures }).map(
        ({ measure, share }) => `${kind} at ${SHARE.format(share)} of its ${measure} budget`,
      ),
    )
    .join(", ")
