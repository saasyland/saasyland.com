import type { AnyRouteMatch, StaticDataRouteOption } from "@tanstack/react-router"
import type { RoleAuthorizeRequest } from "better-auth/plugins/access"
import type * as zod from "zod"

import type { ac } from "~/src/integrations/better-auth/auth.access"
import type { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { auth } from "~/src/integrations/better-auth/auth.server"
import type { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import type { Router } from "~/src/integrations/tanstack-router/router.types"

import type { Session } from "~/src/modules/session/session.types"

export interface Auth {
  activeSession: Pick<Session["select"], "country" | "createdAt" | "expiresAt" | "id" | "ipAddress" | "updatedAt" | "userAgent">
  authSearch: zod.infer<typeof authZodSchemas.authSearch>
  failure: zod.infer<typeof authZodSchemas.failure>
  googleClient: zod.infer<typeof authZodSchemas.clientFile>["web"]
  guard: {
    readonly cause: AnyRouteMatch["cause"]
    readonly context: Pick<Router["context"], "queryClient">
    readonly location: { readonly publicHref: string | undefined }
    readonly matches: Auth["pages"]
    readonly user: Pick<Auth["sessionUser"], "role" | "twoFactorEnabled">
  }
  oauthCredentials: { readonly clientId: string; readonly clientSecret: string }
  pages: readonly { readonly staticData?: StaticDataRouteOption }[]
  permission: RoleAuthorizeRequest<typeof ac.statements>
  repeatedSignUp: zod.infer<typeof authZodSchemas.repeatedSignUp>
  role: (typeof AUTH.ROLE)[keyof typeof AUTH.ROLE]
  session: NonNullable<Auth["sessionResult"]>
  sessionResult: Awaited<ReturnType<typeof auth.api.getSession>>
  sessionUser: Partial<Auth["session"]["user"]>
  signUp: zod.infer<typeof authZodSchemas.signUp>
}
