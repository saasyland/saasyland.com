export const FLAG_FILTER = {
  NO: "no",
  YES: "yes",
} as const

export const FLAG_FILTERS = [FLAG_FILTER.YES, FLAG_FILTER.NO] as const

export type FlagFilter = (typeof FLAG_FILTERS)[number]

export const MAX_FILTER_VALUES = 100
export const MAX_SORTED_COLUMNS = 3

const PAGE_SIZE = { LARGE: 50, LARGEST: 100, MEDIUM: 25, PREVIEW: 5, SMALL: 10 } as const

export const DEFAULT_PAGE_SIZE = PAGE_SIZE.SMALL
export const MAX_PAGE_SIZE = PAGE_SIZE.LARGEST
export const PAGE_SIZES = [PAGE_SIZE.PREVIEW, PAGE_SIZE.SMALL, PAGE_SIZE.MEDIUM, PAGE_SIZE.LARGE, PAGE_SIZE.LARGEST] as const

export type PageSize = (typeof PAGE_SIZES)[number]

export const PREVIEW_PAGE_SIZE = PAGE_SIZE.PREVIEW
export const SEARCH_MAX_LENGTH = 120
