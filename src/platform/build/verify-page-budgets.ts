import { readFileSync, statSync } from "node:fs"
import { join, posix } from "node:path"
import { brotliCompressSync, constants } from "node:zlib"

import { listPrerenderedPages } from "~/src/platform/build-output"
import { BUILD_FILES_PATH_PREFIX } from "~/src/platform/static-files"

import { MESSAGES_QUERY_KEY } from "~/src/integrations/use-intl/i18n.constants"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { BYTES_PER_KILOBYTE } from "~/src/modules/_core/constants/file-size"
import { BUDGET_BROTLI_QUALITY, PAGE_BUDGETS, PAGE_KIND, type PageBudget, type PageKind } from "~/src/modules/_core/constants/performance"

import { BLOG_ARCHIVE } from "~/src/data/blog"

import { ROUTES } from "~/src/routes"

const SCRIPT = /<script\b[^>]*>[\s\S]*?<\/script>/gu
const STYLE = /<style\b[^>]*>[\s\S]*?<\/style>/gu
const COMMENT = /<!--[\s\S]*?-->/gu
const START_TAG = /<[a-zA-Z]/gu
const SCRIPT_PATH = new RegExp(`${BUILD_FILES_PATH_PREFIX}[^"'\\s)]+\\.js`, "gu")
const ROUTER_STATE = "$_TSR.router="
const MESSAGE_QUERY = `["${MESSAGES_QUERY_KEY}",`
const PATH_SEPARATOR = "/"
const SHARE = new Intl.NumberFormat("en-US", { style: "percent" })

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

const kilobytes = (bytes: number): number => bytes / BYTES_PER_KILOBYTE

export const brotliBytesOf = (content: Buffer): number =>
  brotliCompressSync(content, { params: { [constants.BROTLI_PARAM_QUALITY]: BUDGET_BROTLI_QUALITY } }).length

const isUnder = ({ pathname, route }: { pathname: string; route: string }): boolean =>
  pathname === route || pathname.startsWith(`${route}${PATH_SEPARATOR}`)

export const pageKindOf = (page: string): PageKind => {
  const pathname = deLocalizePathname(posix.join(PATH_SEPARATOR, posix.dirname(page)))

  if (pathname === ROUTES.HOME) {
    return PAGE_KIND.HOME
  }

  if (isUnder({ pathname, route: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX })) {
    return PAGE_KIND.CHANGELOG
  }

  if (isUnder({ pathname, route: ROUTES.DOCS.INDEX })) {
    return PAGE_KIND.DOCS
  }

  if (pathname === ROUTES.BLOG.INDEX || isUnder({ pathname, route: `${ROUTES.BLOG.INDEX}/${BLOG_ARCHIVE.PAGE_SEGMENT}` })) {
    return PAGE_KIND.BLOG_INDEX
  }

  if (isUnder({ pathname, route: ROUTES.BLOG.INDEX })) {
    return PAGE_KIND.BLOG_POST
  }

  if (pathname === ROUTES.FEATURES) {
    return PAGE_KIND.FEATURES
  }

  return PAGE_KIND.PAGE
}

export const measurePage = ({ html, scriptBytes }: { html: Buffer; scriptBytes: (path: string) => number }): PageMeasures => {
  const text = html.toString("utf8")
  const routerState = text.match(SCRIPT)?.find((script) => script.includes(ROUTER_STATE)) ?? ""
  const markup = text.replaceAll(SCRIPT, "").replaceAll(STYLE, "").replaceAll(COMMENT, "")
  let scriptTotal = 0

  for (const path of new Set(text.match(SCRIPT_PATH))) {
    scriptTotal += scriptBytes(path)
  }

  return {
    brotliKilobytes: kilobytes(brotliBytesOf(html)),
    elements: [...markup.matchAll(START_TAG)].length,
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

const overBudget = ({ budget, measures }: { budget: PageBudget; measures: PageMeasures }): string[] =>
  MEASURES.filter((measure) => measures[measure] > budget[measure]).map(
    (measure) => `${measure} ${String(Number(measures[measure].toFixed(1)))} > ${String(budget[measure])}`,
  )

const heavier = ({ current, next }: { current: PageMeasures | undefined; next: PageMeasures }): PageMeasures => {
  if (current === undefined) {
    return next
  }

  return {
    brotliKilobytes: Math.max(current.brotliKilobytes, next.brotliKilobytes),
    elements: Math.max(current.elements, next.elements),
    messageQueries: Math.max(current.messageQueries, next.messageQueries),
    routerStateKilobytes: Math.max(current.routerStateKilobytes, next.routerStateKilobytes),
    scriptKilobytes: Math.max(current.scriptKilobytes, next.scriptKilobytes),
  }
}

export const verifyPageBudgets = (client: string): PageBudgetReport => {
  const pages = listPrerenderedPages(client)
  const heaviest = new Map<PageKind, PageMeasures>()
  const problems: string[] = []
  const sizes = new Map<string, number>()
  const scriptBytes = (path: string): number => {
    const size = sizes.get(path) ?? statSync(join(client, path)).size

    sizes.set(path, size)

    return size
  }

  for (const page of pages) {
    const kind = pageKindOf(page)
    const measures = measurePage({ html: readFileSync(join(client, page)), scriptBytes })
    const over = overBudget({ budget: PAGE_BUDGETS[kind], measures })

    if (over.length > 0) {
      problems.push(`${page} (PAGE_BUDGETS.${kind}): ${over.join(", ")}`)
    }

    heaviest.set(kind, heavier({ current: heaviest.get(kind), next: measures }))
  }

  if (problems.length > 0) {
    throw new Error(`Prerendered pages over their performance budget: ${problems.join("; ")}`)
  }

  return { heaviest, pages: pages.length }
}

const usageOf = ({ budget, measures }: { budget: PageBudget; measures: PageMeasures }): { measure: keyof PageMeasures; share: number } => {
  let top: { measure: keyof PageMeasures; share: number } = { measure: "brotliKilobytes", share: 0 }

  for (const measure of MEASURES) {
    const share = measures[measure] / budget[measure]

    if (share > top.share) {
      top = { measure, share }
    }
  }

  return top
}

export const describeBudgets = ({ heaviest }: PageBudgetReport): string =>
  [...heaviest]
    .map(([kind, measures]) => {
      const { measure, share } = usageOf({ budget: PAGE_BUDGETS[kind], measures })

      return `${kind} at ${SHARE.format(share)} of its ${measure} budget`
    })
    .join(", ")
