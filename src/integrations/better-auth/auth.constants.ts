import { TIME } from "~/src/modules/_core/constants/time"

import { APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const EMAIL_LINK_LIFETIME_HOURS = 1

const PROVIDER = {
  CREDENTIAL: "credential",
  GITHUB: "github",
  GOOGLE: "google",
} as const

const ROLE = {
  ADMIN: "admin",
  CUSTOMER: "customer",
  EDITOR: "editor",
} as const

export const AUTH = {
  CHALLENGE_ID_LENGTH: 20,
  COOKIES: {
    DEPLOYED: { cookiePrefix: `__Host-${APP_SLUG}`, defaultCookieAttributes: { secure: true }, useSecureCookies: false },
    LOCAL: { cookiePrefix: APP_SLUG, defaultCookieAttributes: { secure: false }, useSecureCookies: false },
  },
  COOKIE_SEPARATOR: /;\s*/u,
  DECLARED_COLUMN_LENGTH: {
    EMAIL: 64,
    NAME: 32,
  },
  DEFAULT_ROLE: ROLE.CUSTOMER,
  EMAIL_LINK_LIFETIME_HOURS,
  EMAIL_LINK_LIFETIME_SECONDS: EMAIL_LINK_LIFETIME_HOURS * TIME.SECONDS_PER_HOUR,
  FAILED_QUERY_VALUES: "\nparams: ",
  FIELD_ERROR: { PASSWORD_COMPROMISED: "passwordCompromised" },
  GOOGLE_CLIENTS_URL: "https://console.developers.google.com/auth/clients",
  IMAGE_URL_MAX_LENGTH: 2048,
  INTERNAL_PATH_PATTERN: /^\/(?![/\\])[^\p{Cc}\\]*$/u,
  LAST_LOGIN_METHOD_COOKIE: `${APP_SLUG}.last_used_login_method`,
  LIMITS: {
    backupCodeMaxLength: 12,
    backupCodeMinLength: 8,
    emailMaxLength: 254,
    nameMaxLength: 100,
    passwordMaxLength: 1024,
    passwordMinLength: 12,
    twoFactorCodeLength: 6,
  },
  LOGIN_METHOD: {
    EMAIL: "email",
    GITHUB: PROVIDER.GITHUB,
    GOOGLE: PROVIDER.GOOGLE,
  },
  NEW_PASSWORD_PATHS: [
    ROUTES.API.AUTH.ADMIN_CREATE_USER,
    ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD,
    ROUTES.API.AUTH.CHANGE_PASSWORD,
    ROUTES.API.AUTH.RESET_PASSWORD,
    ROUTES.API.AUTH.SET_PASSWORD,
    ROUTES.API.AUTH.SIGN_UP_EMAIL,
  ],
  NO_PERMISSION_PREFIX: "YOU_ARE_NOT_ALLOWED_TO_",
  OAUTH: {
    CLIENTS: {
      [PROVIDER.GITHUB]: {
        authorizeOrigin: "https://github.com",
        avatarHost: "avatars.githubusercontent.com",
        callbackPath: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.CALLBACK}/${PROVIDER.GITHUB}`,
        clientIdFormat: /^(?:[\da-f]{20}|Iv1\.[\da-f]{16}|[IO]v23[\dA-Za-z]{16})$/u,
        clientIdVariable: "AUTH_GITHUB_CLIENT_ID",
        clientSecretVariable: "AUTH_GITHUB_CLIENT_SECRET",
      },
      [PROVIDER.GOOGLE]: {
        authorizeOrigin: "https://accounts.google.com",
        avatarHost: "lh3.googleusercontent.com",
        callbackPath: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.CALLBACK}/${PROVIDER.GOOGLE}`,
        clientIdFormat: /^\d+-[\da-z]+\.apps\.googleusercontent\.com$/u,
        clientIdVariable: "AUTH_GOOGLE_CLIENT_ID",
        clientSecretVariable: "AUTH_GOOGLE_CLIENT_SECRET",
      },
    },
    PROVIDERS: [
      { id: PROVIDER.GITHUB, name: "GitHub" },
      { id: PROVIDER.GOOGLE, name: "Google" },
    ],
  },
  PROVIDER,
  RATE_LIMIT_KEY_PREFIX: "auth:",
  REDIRECT_PARAMETER: "redirect",
  REFERER_HEADER: "referer",
  REPEATED_SIGN_UP_PREFIX: "repeated-sign-up:",
  ROLE,
  ROLES: [ROLE.ADMIN, ROLE.EDITOR, ROLE.CUSTOMER],
  SESSION: {
    COOKIE_CACHE_SECONDS: 60,
  },
  SOCIAL_SIGN_IN_PATH: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_SOCIAL}`,
  TWO_FACTOR_CHALLENGE: {
    ATTEMPTS_PREFIX: "2fa-attempts-",
    COOKIE: "two_factor",
    NO_ATTEMPTS: "0",
    PREFIX: "2fa-",
    SECONDS: 600,
  },
  UNKNOWN_CLIENT: "unknown",
} as const
