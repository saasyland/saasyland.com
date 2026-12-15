import { MILLISECONDS_PER_HOUR } from "../lib/duration.ts"

export const STAR_COUNT_SLOT = "data-star-count"

export const STAR_COUNT_STAMP = "data-star-count-value"

export const STAR_COUNT_REFRESH_HOURS = 1

export const STAR_COUNT_REFRESH_AFTER_MS = STAR_COUNT_REFRESH_HOURS * MILLISECONDS_PER_HOUR

export const STAR_COUNT_REFRESH_SCHEDULE = `0 */${String(STAR_COUNT_REFRESH_HOURS)} * * *`

export const STAR_COUNT_FETCH_TIMEOUT_MS = 3000
