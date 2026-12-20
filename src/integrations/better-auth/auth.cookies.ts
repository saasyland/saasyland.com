import { isLocalMode } from "~/src/platform/hosts"

import { AUTH_COOKIE_SECURITY, type AuthCookieSecurity } from "~/src/integrations/better-auth/auth.constants"

export const authCookieSecurity = (mode: string): AuthCookieSecurity =>
  isLocalMode(mode) ? AUTH_COOKIE_SECURITY.LOCAL : AUTH_COOKIE_SECURITY.DEPLOYED
