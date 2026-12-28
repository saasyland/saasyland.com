import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { TIME } from "~/src/modules/_core/constants/time"

export const SESSION = {
  ATTRIBUTE: "data-session",
  BROWSERS: [
    { name: "Edge", pattern: /\bEdg(?:e|A|iOS)?\//u },
    { name: "Opera", pattern: /\b(?:OPR|Opera)\//u },
    { name: "Samsung Internet", pattern: /\bSamsungBrowser\//u },
    { name: "Vivaldi", pattern: /\bVivaldi\//u },
    { name: "Firefox", pattern: /\b(?:Firefox|FxiOS)\//u },
    { name: "Chrome", pattern: /\b(?:Chrome|CriOS|Chromium)\//u },
    { name: "Safari", pattern: /\bVersion\/[\d.]+(?![\d.]).*\bSafari\//u },
  ],
  COOKIE_NAMES: [`${AUTH.COOKIES.LOCAL.cookiePrefix}.session_token`, `${AUTH.COOKIES.DEPLOYED.cookiePrefix}.session_token`],
  COUNTRY_LENGTH: 2,
  LIFETIME: {
    ABSOLUTE_SECONDS: 2_592_000,
    FRESH_SECONDS: TIME.SECONDS_PER_DAY,
    IDLE_SECONDS: 604_800,
    REFRESH_SECONDS: TIME.SECONDS_PER_DAY,
  },
  MOBILE_USER_AGENT_PATTERN: /mobile|iphone|android|ipad|ipod/iu,
  MUTATION_KEYS: {
    REVOKE: ["session", "revokeSession"],
    REVOKE_OTHER: ["session", "revokeOtherSessions"],
    REVOKE_USER: ["session", "revokeUserSession"],
    REVOKE_USER_SESSIONS: ["session", "revokeUserSessions"],
  },
  QUERY_KEYS: {
    ACTIVE: ["session", "getActiveSessions"],
    ALL: ["session"],
    CURRENT: ["session", "getCurrentSession"],
    RECHECK: ["session", "recheckCurrentSession"],
    USER: ["session", "listUserSessions"],
  },
  STALE_TIME_MS: 60_000,
  SYSTEMS: [
    { name: "iPadOS", pattern: /\biPad\b/u },
    { name: "iOS", pattern: /\b(?:iPhone|iPod)\b/u },
    { name: "Android", pattern: /\bAndroid\b/u },
    { name: "Windows", pattern: /\bWindows\b/u },
    { name: "ChromeOS", pattern: /\bCrOS\b/u },
    { name: "macOS", pattern: /\bMac OS X\b|\bMacintosh\b/u },
    { name: "Linux", pattern: /\bLinux\b/u },
  ],
} as const
