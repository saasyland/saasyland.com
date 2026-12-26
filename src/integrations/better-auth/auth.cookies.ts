import { AUTH_COOKIES, type AuthCookies } from "~/src/integrations/better-auth/auth.constants"
import { isLocalMode } from "~/src/integrations/cloudflare-workers/workers.hosts"

export const authCookiesForMode = (mode: string): AuthCookies => (isLocalMode(mode) ? AUTH_COOKIES.LOCAL : AUTH_COOKIES.DEPLOYED)
