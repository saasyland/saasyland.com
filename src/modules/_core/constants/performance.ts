export const PAGE_HTML_MAX_KILOBYTES = 800

export const WORKER_MAX_FILES = 1000

export const WORKER_MAX_MEBIBYTES = 24

export const BUDGET_BROTLI_QUALITY = 5

export const PAGE_KIND = {
  BLOG_INDEX: "BLOG_INDEX",
  BLOG_POST: "BLOG_POST",
  CHANGELOG: "CHANGELOG",
  DOCS: "DOCS",
  FEATURES: "FEATURES",
  HOME: "HOME",
  PAGE: "PAGE",
} as const

export type PageKind = (typeof PAGE_KIND)[keyof typeof PAGE_KIND]

export interface PageBudget {
  readonly brotliKilobytes: number
  readonly elements: number
  readonly messageQueries: number
  readonly routerStateKilobytes: number
  readonly scriptKilobytes: number
}

export const PAGE_BUDGETS: Readonly<Record<PageKind, PageBudget>> = {
  BLOG_INDEX: { brotliKilobytes: 42, elements: 869, messageQueries: 55, routerStateKilobytes: 118, scriptKilobytes: 1464 },
  BLOG_POST: { brotliKilobytes: 90, elements: 3242, messageQueries: 55, routerStateKilobytes: 93, scriptKilobytes: 1921 },
  CHANGELOG: { brotliKilobytes: 92, elements: 2449, messageQueries: 55, routerStateKilobytes: 155, scriptKilobytes: 2119 },
  DOCS: { brotliKilobytes: 87, elements: 4553, messageQueries: 55, routerStateKilobytes: 151, scriptKilobytes: 2107 },
  FEATURES: { brotliKilobytes: 34, elements: 1562, messageQueries: 55, routerStateKilobytes: 81, scriptKilobytes: 1391 },
  HOME: { brotliKilobytes: 64, elements: 2950, messageQueries: 74, routerStateKilobytes: 136, scriptKilobytes: 1671 },
  PAGE: { brotliKilobytes: 39, elements: 890, messageQueries: 56, routerStateKilobytes: 103, scriptKilobytes: 1444 },
}
