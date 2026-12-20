import { REFRESH_SCHEDULE_HOURS } from "~/src/modules/_core/constants/schedule"
import { MILLISECONDS_PER_HOUR } from "~/src/modules/_core/constants/time"

export const STAR_COUNT_SLOT = "data-star-count"

export const STAR_COUNT_STAMP = "data-star-count-value"

export const STAR_COUNT_FETCH_TIMEOUT_MS = 3000

export const STAR_COUNT_REFRESH_AFTER_MS = REFRESH_SCHEDULE_HOURS * MILLISECONDS_PER_HOUR
