export const RATE_LIMIT_WINDOW_SECONDS = 60

export const RATE_LIMITS = {
  SENSITIVE: { max: 3, window: RATE_LIMIT_WINDOW_SECONDS },
  TOKEN: { max: 5, window: RATE_LIMIT_WINDOW_SECONDS },
} as const

export const RECIPIENT_EMAILS_PER_HOUR = 3
export const EXPIRED_COUNTERS_PER_CLEANUP = 100
export const RECIPIENT_LIMIT_REACHED = "an email was not sent: its recipient reached the hourly limit"
