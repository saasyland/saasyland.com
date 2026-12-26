import { AUTH_COOKIES } from "~/src/integrations/better-auth/auth.constants"

import { SECONDS_PER_DAY } from "~/src/modules/_core/constants/time"

export const BROWSERS = [
  { name: "Edge", pattern: /\bEdg(?:e|A|iOS)?\//u },
  { name: "Opera", pattern: /\b(?:OPR|Opera)\//u },
  { name: "Samsung Internet", pattern: /\bSamsungBrowser\//u },
  { name: "Vivaldi", pattern: /\bVivaldi\//u },
  { name: "Firefox", pattern: /\b(?:Firefox|FxiOS)\//u },
  { name: "Chrome", pattern: /\b(?:Chrome|CriOS|Chromium)\//u },
  { name: "Safari", pattern: /\bVersion\/[\d.]+(?![\d.]).*\bSafari\//u },
] as const

export const MOBILE_USER_AGENT_PATTERN = /mobile|iphone|android|ipad|ipod/iu

const SESSION_ABSOLUTE_DAYS = 30

export const SESSION_ATTRIBUTE = "data-session"

export const SESSION_COOKIE_NAMES = [
  `${AUTH_COOKIES.LOCAL.cookiePrefix}.session_token`,
  `${AUTH_COOKIES.DEPLOYED.cookiePrefix}.session_token`,
] as const

export const SESSION_COUNTRY_LENGTH = 2

const SESSION_IDLE_DAYS = 7

export const SESSION_LIFETIME = {
  ABSOLUTE_SECONDS: SECONDS_PER_DAY * SESSION_ABSOLUTE_DAYS,
  FRESH_SECONDS: SECONDS_PER_DAY,
  IDLE_SECONDS: SECONDS_PER_DAY * SESSION_IDLE_DAYS,
  REFRESH_SECONDS: SECONDS_PER_DAY,
} as const

export const SESSION_MUTATION_KEYS = {
  REVOKE: ["session", "revokeSession"],
  REVOKE_OTHER: ["session", "revokeOtherSessions"],
  REVOKE_USER: ["session", "revokeUserSession"],
  REVOKE_USER_SESSIONS: ["session", "revokeUserSessions"],
} as const

export const SESSION_QUERY_KEYS = {
  ACTIVE: ["session", "getActiveSessions"],
  ALL: ["session"],
  CURRENT: ["session", "getCurrentSession"],
  RECHECK: ["session", "recheckCurrentSession"],
  USER: ["session", "listUserSessions"],
} as const

export const SESSION_STALE_TIME_MS = 60_000

export const SYSTEMS = [
  { name: "iPadOS", pattern: /\biPad\b/u },
  { name: "iOS", pattern: /\b(?:iPhone|iPod)\b/u },
  { name: "Android", pattern: /\bAndroid\b/u },
  { name: "Windows", pattern: /\bWindows\b/u },
  { name: "ChromeOS", pattern: /\bCrOS\b/u },
  { name: "macOS", pattern: /\bMac OS X\b|\bMacintosh\b/u },
  { name: "Linux", pattern: /\bLinux\b/u },
] as const
