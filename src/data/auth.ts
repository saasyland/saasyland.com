import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"

import { ROUTES } from "~/src/routes"

export const OAUTH_CLIENT_ID_VARIABLE = {
  [AUTH_PROVIDER.GITHUB]: "AUTH_GITHUB_CLIENT_ID",
  [AUTH_PROVIDER.GOOGLE]: "AUTH_GOOGLE_CLIENT_ID",
} as const

interface OAuthClient {
  readonly authorizeOrigin: string
  readonly clientIdFormat: RegExp
  readonly clientIdVariable: (typeof OAUTH_CLIENT_ID_VARIABLE)[keyof typeof OAUTH_CLIENT_ID_VARIABLE]
}

export const AUTH_ASSURANCES = ["coverage", "pricing", "ownership"] as const

export const OAUTH_PROVIDERS = [
  { id: AUTH_PROVIDER.GITHUB, name: "GitHub" },
  { id: AUTH_PROVIDER.GOOGLE, name: "Google" },
] as const

export const SETTINGS_TAB = {
  ACCOUNT: "account",
  BUSINESS: "business",
  CONNECTED_ACCOUNTS: "connected-accounts",
  PREFERENCES: "preferences",
  PROFILE: "profile",
  SECURITY: "security",
  SESSIONS: "sessions",
} as const

export const SETTINGS_TABS = [
  SETTINGS_TAB.PROFILE,
  SETTINGS_TAB.PREFERENCES,
  SETTINGS_TAB.SECURITY,
  SETTINGS_TAB.SESSIONS,
  SETTINGS_TAB.CONNECTED_ACCOUNTS,
  SETTINGS_TAB.BUSINESS,
  SETTINGS_TAB.ACCOUNT,
] as const

export type SettingsTab = (typeof SETTINGS_TAB)[keyof typeof SETTINGS_TAB]

export const AUTH_FIELD_CLASSES = {
  INPUT: "h-11 px-3 text-foreground transition-[border-color,box-shadow] duration-200 ease-exp",
  SUBMIT: "h-11 w-full gap-2 px-5 text-body-sm font-semibold transition-[background-color,color,translate]",
} as const

export const SETTINGS_LAYOUT_CLASS = "grid w-full gap-6 lg:grid-cols-[13rem_minmax(0,48rem)] lg:items-start lg:gap-10"

export const SETTINGS_ROW_CLASS = "gap-3 px-(--card-spacing) py-4 @md/field-group:gap-8"

export const SETTINGS_CONTROL_CLASS = "flex flex-col gap-3 @md/field-group:shrink-0 @md/field-group:basis-64"

export const SETTINGS_ACTIONS_CLASS = "flex flex-wrap justify-end gap-2 @md/field-group:shrink-0"

export const TWO_FACTOR_INTENT = {
  DISABLE: "disable",
  ENABLE: "enable",
  REGENERATE: "regenerate",
} as const

export type TwoFactorIntent = (typeof TWO_FACTOR_INTENT)[keyof typeof TWO_FACTOR_INTENT]

export const OAUTH_CLIENTS = {
  [AUTH_PROVIDER.GITHUB]: {
    authorizeOrigin: "https://github.com",
    clientIdFormat: /^(?:[\da-f]{20}|Iv1\.[\da-f]{16}|[IO]v23[\dA-Za-z]{16})$/u,
    clientIdVariable: OAUTH_CLIENT_ID_VARIABLE[AUTH_PROVIDER.GITHUB],
  },
  [AUTH_PROVIDER.GOOGLE]: {
    authorizeOrigin: "https://accounts.google.com",
    clientIdFormat: /^\d+-[\da-z]+\.apps\.googleusercontent\.com$/u,
    clientIdVariable: OAUTH_CLIENT_ID_VARIABLE[AUTH_PROVIDER.GOOGLE],
  },
} as const satisfies Record<(typeof OAUTH_PROVIDERS)[number]["id"], OAuthClient>

export const SOCIAL_SIGN_IN_PATH = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_SOCIAL}`
