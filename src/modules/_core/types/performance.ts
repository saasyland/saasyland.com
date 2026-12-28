import type { PERFORMANCE } from "~/src/modules/_core/constants/performance"

export interface Performance {
  budgetReport: {
    readonly heaviest: ReadonlyMap<Performance["pageKind"], Performance["pageMeasures"]>
    readonly pages: number
  }
  pageBudget: {
    readonly brotliKilobytes: number
    readonly elements: number
    readonly messageQueries: number
    readonly routerStateKilobytes: number
    readonly scriptKilobytes: number
  }
  pageKind: (typeof PERFORMANCE.PAGE.KIND)[keyof typeof PERFORMANCE.PAGE.KIND]
  pageMeasures: {
    readonly brotliKilobytes: number
    readonly elements: number
    readonly messageQueries: number
    readonly routerStateKilobytes: number
    readonly scriptKilobytes: number
  }
  pageRouteMatch: (typeof PERFORMANCE.PAGE.ROUTE_MATCH)[keyof typeof PERFORMANCE.PAGE.ROUTE_MATCH]
}
