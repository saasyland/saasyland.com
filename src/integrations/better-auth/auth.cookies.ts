import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { isLocalMode } from "~/src/integrations/cloudflare-workers/workers.hosts"

export const authCookiesForMode = (mode: string) => (isLocalMode(mode) ? AUTH.COOKIES.LOCAL : AUTH.COOKIES.DEPLOYED)
