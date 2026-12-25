import { SECONDS_PER_HOUR, SECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"

export const RATE_LIMITS = {
  BILLING: { max: 10, window: SECONDS_PER_MINUTE },
  RECIPIENT_EMAILS: { max: 3, window: SECONDS_PER_HOUR },
  SENSITIVE: { max: 3, window: SECONDS_PER_MINUTE },
  TOKEN: { max: 5, window: SECONDS_PER_MINUTE },
} as const

export const EXPIRED_COUNTERS_PER_CLEANUP = 100
