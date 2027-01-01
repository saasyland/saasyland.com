import { adminClient, inferAdditionalFields, lastLoginMethodClient, twoFactorClient } from "better-auth/client/plugins"
import { createAuthClient } from "better-auth/react"

import { ROLES, ac } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authError } from "~/src/integrations/better-auth/auth.errors"
import type { auth } from "~/src/integrations/better-auth/auth.server"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { ROUTES } from "~/src/routes"

export const authClient = createAuthClient({
  basePath: ROUTES.API.AUTH.BASE,
  fetchOptions: {
    onError: ({ error }) => {
      throw authError(authZodSchemas.failure.parse(error))
    },

    throw: true,
  },
  plugins: [
    adminClient({ ac, roles: ROLES }),
    inferAdditionalFields<typeof auth>(),
    lastLoginMethodClient({ cookieName: AUTH.LAST_LOGIN_METHOD_COOKIE }),
    twoFactorClient(),
  ],
})
