import { SECONDS_PER_HOUR } from "~/src/modules/_core/constants/time"

import { APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const AUTH_COOKIES = {
  DEPLOYED: { cookiePrefix: `__Host-${APP_SLUG}`, defaultCookieAttributes: { secure: true }, useSecureCookies: false },
  LOCAL: { cookiePrefix: APP_SLUG, defaultCookieAttributes: { secure: false }, useSecureCookies: false },
} as const

export type AuthCookies = (typeof AUTH_COOKIES)[keyof typeof AUTH_COOKIES]

export const AUTH_PROVIDER = {
  CREDENTIAL: "credential",
  GITHUB: "github",
  GOOGLE: "google",
} as const

export const AUTH_RATE_LIMIT_KEY_PREFIX = "auth:"
export const BACKUP_CODE_MAX_LENGTH = 12
export const BACKUP_CODE_MIN_LENGTH = 8
export const CHALLENGE_ID_LENGTH = 20
export const COOKIE_SEPARATOR = /;\s*/u

export const DECLARED_COLUMN_LENGTH = {
  EMAIL: 64,
  NAME: 32,
} as const

export const EMAIL_LINK_LIFETIME_HOURS = 1
export const EMAIL_LINK_LIFETIME_SECONDS = EMAIL_LINK_LIFETIME_HOURS * SECONDS_PER_HOUR
export const EMAIL_MAX_LENGTH = 254
export const FAILED_QUERY_VALUES = "\nparams: "
export const GOOGLE_CLIENTS_URL = "https://console.developers.google.com/auth/clients"
export const IMAGE_URL_MAX_LENGTH = 2048
export const INTERNAL_PATH_PATTERN = /^\/(?![/\\])[^\p{Cc}\\]*$/u
export const LAST_LOGIN_METHOD_COOKIE = `${APP_SLUG}.last_used_login_method`

export const LOGIN_METHOD = {
  EMAIL: "email",
  GITHUB: AUTH_PROVIDER.GITHUB,
  GOOGLE: AUTH_PROVIDER.GOOGLE,
} as const

export const NAME_MAX_LENGTH = 100

export const NEW_PASSWORD_PATHS = [
  ROUTES.API.AUTH.ACCEPT_INVITATION,
  ROUTES.API.AUTH.ADMIN_CREATE_USER,
  ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD,
  ROUTES.API.AUTH.CHANGE_PASSWORD,
  ROUTES.API.AUTH.RESET_PASSWORD,
  ROUTES.API.AUTH.SET_PASSWORD,
  ROUTES.API.AUTH.SIGN_UP_EMAIL,
]

export const PASSWORD_MAX_LENGTH = 1024
export const PASSWORD_MIN_LENGTH = 12
export const REDIRECT_PARAMETER = "redirect"
export const REFERER_HEADER = "referer"
export const REPEATED_SIGN_UP_PREFIX = "repeated-sign-up:"
export const SESSION_COOKIE_CACHE_SECONDS = 60

export const TWO_FACTOR_CHALLENGE = {
  ATTEMPTS_PREFIX: "2fa-attempts-",
  COOKIE: "two_factor",
  NO_ATTEMPTS: "0",
  PREFIX: "2fa-",
  SECONDS: 600,
  TRUSTED_DEVICE_COOKIE: "trust_device",
} as const

export const TWO_FACTOR_CODE_LENGTH = 6

export const AUTH_VALIDATION_PARAMS: Record<string, Record<string, number>> = {
  backupCodeMaxLength: { max: BACKUP_CODE_MAX_LENGTH },
  emailMaxLength: { max: EMAIL_MAX_LENGTH },
  nameMaxLength: { max: NAME_MAX_LENGTH },
  passwordMaxLength: { max: PASSWORD_MAX_LENGTH },
  passwordMinLength: { min: PASSWORD_MIN_LENGTH },
  twoFactorCodeLength: { length: TWO_FACTOR_CODE_LENGTH },
}

export const UNKNOWN_CLIENT = "unknown"
