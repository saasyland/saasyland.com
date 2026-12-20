import { AUTH_COOKIES } from "~/src/integrations/better-auth/auth.constants"

import { SECONDS_PER_DAY } from "~/src/modules/_core/constants/time"

export const SESSION_COOKIE_NAMES = [
  `${AUTH_COOKIES.LOCAL.cookiePrefix}.session_token`,
  `${AUTH_COOKIES.DEPLOYED.cookiePrefix}.session_token`,
] as const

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
