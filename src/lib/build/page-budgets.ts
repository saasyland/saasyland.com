import { readFileSync, statSync } from "node:fs"
import { join, posix } from "node:path"
import { brotliCompressSync, constants } from "node:zlib"
import { type DefaultTreeAdapterTypes, defaultTreeAdapter, html as htmlSpec, parse } from "parse5"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { formatterFor } from "~/src/integrations/use-intl/i18n.format"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { PERFORMANCE } from "~/src/modules/_core/constants/performance"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import type { Performance } from "~/src/modules/_core/types/performance"

import { listPrerenderedPages } from "~/src/lib/build/build-output"
import { isUnderPath } from "~/src/lib/navigation/under-path"

import { ROUTES } from "~/src/routes"

const SCRIPT_PATH = new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}[^"'\s)]+\.js`, "gu")
const ROUTER_STATE = "$_TSR.router="
const MESSAGE_QUERY = `["${I18N.MESSAGES.QUERY_KEY.join(",")}",`
const PATH_SEPARATOR = "/"
const format = formatterFor(I18N.DEFAULT_LOCALE)
const SCRIPT_TAG: string = htmlSpec.TAG_NAMES.SCRIPT
const UNRENDERED: ReadonlySet<string> = new Set([SCRIPT_TAG, htmlSpec.TAG_NAMES.STYLE])

const PAGE_KIND_ROUTES: readonly {
  readonly kind: Performance["pageKind"]
  readonly match: Performance["pageRouteMatch"]
  readonly route: string
}[] = [
  { kind: PERFORMANCE.PAGE.KIND.CHANGELOG, match: PERFORMANCE.PAGE.ROUTE_MATCH.UNDER, route: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX },
  { kind: PERFORMANCE.PAGE.KIND.DOCS, match: PERFORMANCE.PAGE.ROUTE_MATCH.UNDER, route: ROUTES.DOCS.INDEX },
  { kind: PERFORMANCE.PAGE.KIND.BLOG_INDEX, match: PERFORMANCE.PAGE.ROUTE_MATCH.EXACT, route: ROUTES.BLOG.INDEX },
  {
    kind: PERFORMANCE.PAGE.KIND.BLOG_INDEX,
    match: PERFORMANCE.PAGE.ROUTE_MATCH.UNDER,
    route: `${ROUTES.BLOG.INDEX}/${BLOG.ARCHIVE.PAGE_SEGMENT}`,
  },
  { kind: PERFORMANCE.PAGE.KIND.BLOG_POST, match: PERFORMANCE.PAGE.ROUTE_MATCH.UNDER, route: ROUTES.BLOG.INDEX },
  { kind: PERFORMANCE.PAGE.KIND.FEATURES, match: PERFORMANCE.PAGE.ROUTE_MATCH.EXACT, route: ROUTES.FEATURES },
  { kind: PERFORMANCE.PAGE.KIND.HOME, match: PERFORMANCE.PAGE.ROUTE_MATCH.EXACT, route: ROUTES.HOME },
]

const kilobytes = (bytes: number): number => bytes / FILE_SIZE.BYTES_PER_KILOBYTE

export const brotliBytesOf = (content: Buffer): number =>
  brotliCompressSync(content, { params: { [constants.BROTLI_PARAM_QUALITY]: PERFORMANCE.BUDGET_BROTLI_QUALITY } }).length

const ROUTE_MATCHERS: Readonly<
  Record<Performance["pageRouteMatch"], (candidate: { readonly pathname: string; readonly route: string }) => boolean>
> = {
  EXACT: ({ pathname, route }) => pathname === route,
  UNDER: ({ pathname, route }) => isUnderPath({ parent: route, path: pathname }),
}

export const pageKindOf = (page: string): Performance["pageKind"] => {
  const pathname = deLocalizePathname(posix.join(PATH_SEPARATOR, posix.dirname(page)))

  return PAGE_KIND_ROUTES.find(({ match, route }) => ROUTE_MATCHERS[match]({ pathname, route }))?.kind ?? PERFORMANCE.PAGE.KIND.PAGE
}

const childElements = (node: DefaultTreeAdapterTypes.ParentNode): DefaultTreeAdapterTypes.Element[] =>
  defaultTreeAdapter.getChildNodes(node).filter((child) => defaultTreeAdapter.isElementNode(child))

const elementsUnder = (node: DefaultTreeAdapterTypes.ParentNode): DefaultTreeAdapterTypes.Element[] => {
  const elements = childElements(node)
  for (const element of elements) {
    elements.push(...childElements(element))
  }

  return elements
}

const textOf = (element: DefaultTreeAdapterTypes.Element): string =>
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
}): Performance["pageMeasures"] => {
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

const MEASURES: readonly (keyof Performance["pageMeasures"])[] = [
  "brotliKilobytes",
  "elements",
  "messageQueries",
  "routerStateKilobytes",
  "scriptKilobytes",
]

const overBudget = ({
  budget,
  measures,
}: {
  readonly budget: Performance["pageBudget"]
  readonly measures: Performance["pageMeasures"]
}): string[] =>
  MEASURES.filter((measure) => measures[measure] > budget[measure]).map(
    (measure) => `${measure} ${Number(measures[measure].toFixed(1))} > ${budget[measure]}`,
  )

const heavier = ({
  current,
  next,
}: {
  readonly current: Performance["pageMeasures"]
  readonly next: Performance["pageMeasures"]
}): Performance["pageMeasures"] => ({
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

export const verifyPageBudgets = (client: string): Performance["budgetReport"] => {
  const scriptBytes = readScriptSizes(client)
  const heaviest = new Map<Performance["pageKind"], Performance["pageMeasures"]>()

  const pages = listPrerenderedPages(client).map((page) => {
    const kind = pageKindOf(page)
    const measures = measurePage({ html: readFileSync(join(client, page)), scriptBytes })
    heaviest.set(kind, heavier({ current: heaviest.get(kind) ?? measures, next: measures }))

    return { kind, over: overBudget({ budget: PERFORMANCE.PAGE.BUDGETS[kind], measures }), page }
  })

  const problems = pages
    .filter(({ over }) => over.some(Boolean))
    .map(({ kind, over, page }) => `${page} (PERFORMANCE.PAGE.BUDGETS.${kind}): ${over.join(", ")}`)
  const [problem] = problems

  if (problem) {
    throw new Error(`Prerendered pages over their performance budget: ${problems.join("; ")}`)
  }

  return { heaviest, pages: pages.length }
}

const highestUsage = ({
  budget,
  measures,
}: {
  readonly budget: Performance["pageBudget"]
  readonly measures: Performance["pageMeasures"]
}): {
  readonly measure: keyof Performance["pageMeasures"]
  readonly share: number
}[] =>
  MEASURES.map((measure) => ({ measure, share: measures[measure] / budget[measure] }))
    .toSorted((first, second) => second.share - first.share)
    .slice(0, 1)

export const describeBudgets = ({ heaviest }: Performance["budgetReport"]): string =>
  [...heaviest]
    .flatMap(([kind, measures]) =>
      highestUsage({ budget: PERFORMANCE.PAGE.BUDGETS[kind], measures }).map(
        ({ measure, share }) => `${kind} at ${format.number(share, I18N.FORMATS.number.percent)} of its ${measure} budget`,
      ),
    )
    .join(", ")
