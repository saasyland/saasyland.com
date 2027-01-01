import { TIME } from "~/src/modules/_core/constants/time"

import { APP_DOMAIN } from "~/src/presentation/branding"

const COOKIE = {
  DAYS: 365,
  MAX_VALUE_LENGTH: 2048,
  PREFIX: `${APP_DOMAIN}_data_grid_`,
} as const

const DENSITY = {
  COMFORTABLE: "comfortable",
  COMPACT: "compact",
} as const

const FILTER = {
  DATE_RANGE: "dateRange",
  MULTI_SELECT: "multiSelect",
  NUMBER_RANGE: "numberRange",
  SELECT: "select",
  TEXT: "text",
} as const

export const TABLE = {
  ACTIONS_COLUMN_ID: "actions",
  ACTIONS_SIZE: 56,
  ALIGN: {
    END: "end",
  },
  COLUMN_MOVE: {
    AFTER: "movedAfter",
    BEFORE: "movedBefore",
  },
  COOKIE,
  DEFAULT_COLUMN: { maxSize: 640, minSize: 96, size: 176 },
  DENSITIES: [DENSITY.COMFORTABLE, DENSITY.COMPACT],
  DENSITY,
  FILTER,
  FILTER_FNS: {
    [FILTER.DATE_RANGE]: "dateInRange",
    [FILTER.MULTI_SELECT]: "arrHas",
    [FILTER.NUMBER_RANGE]: "numberInRange",
    [FILTER.SELECT]: "equalsString",
    [FILTER.TEXT]: "includesString",
  },
  MIN_SCROLL_WIDTH: 240,
  NESTED_ID_SEPARATOR: "_",
  NESTED_KEY_SEPARATOR: ".",
  NO_FIXED_COLUMNS: { actions: false, reorderable: false, selectable: false },
  OPTION_SEARCH_MIN: 8,
  PIN: {
    END: "end",
    START: "start",
  },
  PINNED_CELL: { "data-pinned": "" },
  PREFERENCES_COOKIE_MAX_AGE: TIME.SECONDS_PER_DAY * COOKIE.DAYS,
  QUERY_KEYS: { NO_PAGE: ["data-grid"] },
  REORDER_COLUMN_ID: "reorder",
  SELECT_COLUMN_ID: "select",
  TYPING_DELAY_MS: 300,
} as const
