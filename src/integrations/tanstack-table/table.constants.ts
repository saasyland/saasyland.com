import { DATA_GRID_COOKIE } from "~/src/modules/_core/constants/data-grid"
import { SECONDS_PER_DAY } from "~/src/modules/_core/constants/time"

export const ACTIONS_COLUMN_ID = "actions"
export const BYTE_ORDER_MARK = "﻿"

export const COLUMN_MOVE = {
  AFTER: "movedAfter",
  BEFORE: "movedBefore",
} as const

export const CSV_FORMULA_START = /^[\t\r+=@-]/u
export const CSV_LINE_BREAK = "\r\n"
export const CSV_NEEDS_QUOTES = /[",\r\n]/u
export const CSV_QUOTE = /"/gu

export const DATA_GRID_ALIGN = {
  END: "end",
} as const

export const DATA_GRID_DENSITY = {
  COMFORTABLE: "comfortable",
  COMPACT: "compact",
} as const

export const DATA_GRID_DENSITIES = [DATA_GRID_DENSITY.COMFORTABLE, DATA_GRID_DENSITY.COMPACT] as const

export const DATA_GRID_FILTER = {
  DATE_RANGE: "dateRange",
  MULTI_SELECT: "multiSelect",
  NUMBER_RANGE: "numberRange",
  SELECT: "select",
  TEXT: "text",
} as const

export const DATA_GRID_FILTER_FNS = {
  [DATA_GRID_FILTER.DATE_RANGE]: "dateInRange",
  [DATA_GRID_FILTER.MULTI_SELECT]: "arrHas",
  [DATA_GRID_FILTER.NUMBER_RANGE]: "numberInRange",
  [DATA_GRID_FILTER.SELECT]: "equalsString",
  [DATA_GRID_FILTER.TEXT]: "includesString",
} as const satisfies Record<(typeof DATA_GRID_FILTER)[keyof typeof DATA_GRID_FILTER], string>

export const DATA_GRID_PIN = {
  END: "end",
  START: "start",
} as const

export const DATA_GRID_TYPING_DELAY_MS = 300
export const DEFAULT_COLUMN = { maxSize: 640, minSize: 96, size: 176 }
export const NESTED_ID_SEPARATOR = "_"
export const NESTED_KEY_SEPARATOR = "."
export const NO_FIXED_COLUMNS = { actions: false, reorderable: false, selectable: false }
export const PREFERENCES_COOKIE_MAX_AGE = SECONDS_PER_DAY * DATA_GRID_COOKIE.DAYS
export const REORDER_COLUMN_ID = "reorder"
export const SELECT_COLUMN_ID = "select"
