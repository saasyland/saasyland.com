import { TIME } from "~/src/modules/_core/constants/time"

export const RATE_LIMIT = {
  EXPIRED_COUNTERS_PER_CLEANUP: 100,
  FIRST_LIMIT: "first_limit",
  LIMITS: {
    BILLING: { max: 10, window: TIME.SECONDS_PER_MINUTE },
    RECIPIENT_EMAILS: { max: 3, window: TIME.SECONDS_PER_HOUR },
    SENSITIVE: { max: 3, window: TIME.SECONDS_PER_MINUTE },
    TOKEN: { max: 5, window: TIME.SECONDS_PER_MINUTE },
  },
  RECIPIENT_KEY_PREFIX: "recipient:",
  REFUSALS: "refusals",
} as const
