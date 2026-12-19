import { SECONDS_PER_DAY } from "~/src/modules/_core/constants/time"

import { APP_SLUG } from "~/src/presentation/branding"

const SESSION_TOKEN_COOKIE = `${APP_SLUG}.session_token`

export const SESSION_COOKIE_NAMES = [SESSION_TOKEN_COOKIE, `__Secure-${SESSION_TOKEN_COOKIE}`] as const

export const SESSION_ATTRIBUTE = "data-session"

export const SESSION_COUNTRY_LENGTH = 2

export const SESSION_QUERY_KEYS = {
  ACTIVE: ["session", "getActiveSessions"],
  ALL: ["session"],
  CURRENT: ["session", "getCurrentSession"],
  RECHECK: ["session", "recheckCurrentSession"],
  USER: ["session", "listUserSessions"],
} as const

export const SESSION_MUTATION_KEYS = {
  REVOKE: ["session", "revokeSession"],
  REVOKE_OTHER: ["session", "revokeOtherSessions"],
  REVOKE_USER: ["session", "revokeUserSession"],
  REVOKE_USER_SESSIONS: ["session", "revokeUserSessions"],
} as const

export const SESSION_STALE_TIME_MS = 60_000

const SESSION_ABSOLUTE_DAYS = 30
const SESSION_IDLE_DAYS = 7

export const SESSION_LIFETIME = {
  ABSOLUTE_SECONDS: SECONDS_PER_DAY * SESSION_ABSOLUTE_DAYS,
  FRESH_SECONDS: SECONDS_PER_DAY,
  IDLE_SECONDS: SECONDS_PER_DAY * SESSION_IDLE_DAYS,
  REFRESH_SECONDS: SECONDS_PER_DAY,
} as const
