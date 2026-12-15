import { SECONDS_PER_DAY, SECONDS_PER_HOUR } from "~/src/lib/duration"

import { APP_SLUG } from "~/src/presentation/branding"

export const AUTH_PROVIDER = {
  CREDENTIAL: "credential",
  GITHUB: "github",
  GOOGLE: "google",
} as const

export const SESSION_COOKIE_CACHE_SECONDS = 60

export const TWO_FACTOR_CHALLENGE = {
  ATTEMPTS_PREFIX: "2fa-attempts-",
  COOKIE: "two_factor",
  NO_ATTEMPTS: "0",
  PREFIX: "2fa-",
  SECONDS: 600,
} as const

export const TRUSTED_DEVICE = {
  COOKIE: "trust_device",
  DAYS: 30,
  SEPARATOR: "!",
} as const

export const TRUSTED_DEVICE_SECONDS = TRUSTED_DEVICE.DAYS * SECONDS_PER_DAY

export const EMAIL_LINK_LIFETIME_HOURS = 1
export const EMAIL_LINK_LIFETIME_SECONDS = EMAIL_LINK_LIFETIME_HOURS * SECONDS_PER_HOUR

export const LOGIN_METHOD = {
  EMAIL: "email",
  GITHUB: AUTH_PROVIDER.GITHUB,
  GOOGLE: AUTH_PROVIDER.GOOGLE,
} as const

export const LAST_LOGIN_METHOD_COOKIE = `${APP_SLUG}.last_used_login_method`
