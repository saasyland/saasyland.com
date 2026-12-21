import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"

import { ROUTES } from "~/src/routes"

export const OAUTH_CLIENT_ID_VARIABLE = {
  [AUTH_PROVIDER.GITHUB]: "AUTH_GITHUB_CLIENT_ID",
  [AUTH_PROVIDER.GOOGLE]: "AUTH_GOOGLE_CLIENT_ID",
} as const

interface OAuthClient {
  readonly authorizeOrigin: string
  readonly avatarHost: string
  readonly clientIdFormat: RegExp
  readonly clientIdVariable: (typeof OAUTH_CLIENT_ID_VARIABLE)[keyof typeof OAUTH_CLIENT_ID_VARIABLE]
  readonly clientSecretVariable: string
}

export interface OAuthCredentials {
  readonly clientId: string
  readonly clientSecret: string
}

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

export const OAUTH_CLIENTS = {
  [AUTH_PROVIDER.GITHUB]: {
    authorizeOrigin: "https://github.com",
    avatarHost: "avatars.githubusercontent.com",
    clientIdFormat: /^(?:[\da-f]{20}|Iv1\.[\da-f]{16}|[IO]v23[\dA-Za-z]{16})$/u,
    clientIdVariable: OAUTH_CLIENT_ID_VARIABLE[AUTH_PROVIDER.GITHUB],
    clientSecretVariable: "AUTH_GITHUB_CLIENT_SECRET",
  },
  [AUTH_PROVIDER.GOOGLE]: {
    authorizeOrigin: "https://accounts.google.com",
    avatarHost: "lh3.googleusercontent.com",
    clientIdFormat: /^\d+-[\da-z]+\.apps\.googleusercontent\.com$/u,
    clientIdVariable: OAUTH_CLIENT_ID_VARIABLE[AUTH_PROVIDER.GOOGLE],
    clientSecretVariable: "AUTH_GOOGLE_CLIENT_SECRET",
  },
} as const satisfies Record<(typeof OAUTH_PROVIDERS)[number]["id"], OAuthClient>

export const SOCIAL_SIGN_IN_PATH = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_SOCIAL}`
