import { isLocalMode } from "~/src/platform/hosts"

import { AUTH_COOKIES, type AuthCookies } from "~/src/integrations/better-auth/auth.constants"

export const authCookiesForMode = (mode: string): AuthCookies => (isLocalMode(mode) ? AUTH_COOKIES.LOCAL : AUTH_COOKIES.DEPLOYED)
