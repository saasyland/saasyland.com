const REFRESH_HOURS = 1

export const SCHEDULE = {
  REFRESH: { CRON: `0 */${REFRESH_HOURS} * * *`, HOURS: REFRESH_HOURS },
} as const
