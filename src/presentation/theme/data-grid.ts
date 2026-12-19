import { APP_DOMAIN } from "~/src/presentation/branding"

export const DATA_GRID_COOKIE = {
  DAYS: 365,
  MAX_VALUE_LENGTH: 2048,
  PREFIX: `${APP_DOMAIN}_data_grid_`,
} as const

export const DATA_GRID_PINNED_CELL = { "data-pinned": "" } as const

export const DATA_GRID_OPTION_SEARCH_MIN = 8
