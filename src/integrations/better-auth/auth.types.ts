import type { RoleAuthorizeRequest } from "better-auth/plugins/access"
import type * as zod from "zod"

import type { ac } from "~/src/integrations/better-auth/auth.access"
import type { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { auth } from "~/src/integrations/better-auth/auth.server"
import type { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import type { Session } from "~/src/modules/session/session.types"

export interface Auth {
  activeSession: Pick<Session["select"], "country" | "createdAt" | "expiresAt" | "id" | "ipAddress" | "updatedAt" | "userAgent">
  authSearch: zod.infer<typeof authZodSchemas.authSearch>
  errorKey: (typeof AUTH.ERROR_MESSAGES)[keyof typeof AUTH.ERROR_MESSAGES]
  oauthCredentials: { readonly clientId: string; readonly clientSecret: string }
  permission: RoleAuthorizeRequest<typeof ac.statements>
  role: (typeof AUTH.ROLE)[keyof typeof AUTH.ROLE]
  session: NonNullable<Auth["sessionResult"]>
  sessionResult: Awaited<ReturnType<typeof auth.api.getSession>>
  sessionUser: Partial<Auth["session"]["user"]>
}
