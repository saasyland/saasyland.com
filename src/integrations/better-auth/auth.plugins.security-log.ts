import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin, HookEndpointContext } from "better-auth"
import { createAuthMiddleware, isAPIError } from "better-auth/api"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { logSecurityEvent } from "~/src/modules/audit-log/audit-log.security"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"

import { ROUTES } from "~/src/routes"

const TWO_FACTOR_PATHS = new Set<string | undefined>([
  ROUTES.API.AUTH.TWO_FACTOR_VERIFY_BACKUP_CODE,
  ROUTES.API.AUTH.TWO_FACTOR_VERIFY_OTP,
  ROUTES.API.AUTH.TWO_FACTOR_VERIFY_TOTP,
])

const REFUSAL_STATUSES = new Set<number>([HTTP.STATUS.FORBIDDEN, HTTP.STATUS.UNAUTHORIZED])

const failed = (returned: HookEndpointContext["context"]["returned"]): boolean =>
  isAPIError(returned) && returned.statusCode >= HTTP.STATUS.BAD_REQUEST

const redirectsWithError = (returned: HookEndpointContext["context"]["returned"]): boolean =>
  isAPIError(returned) && auditLogZodSchemas.errorRedirect.safeParse(new Headers(returned.headers).get("location")).success

const signInOutcome = ({ newSession, returned }: HookEndpointContext["context"]): AuditLog["securityOutcome"] => {
  if (newSession) {
    return AUDIT_LOG.SECURITY_OUTCOME.SUCCESS
  }

  if (failed(returned) || redirectsWithError(returned)) {
    return AUDIT_LOG.SECURITY_OUTCOME.FAILURE
  }

  return AUDIT_LOG.SECURITY_OUTCOME.CHALLENGED
}

const signInMethod = ({ params, path }: Pick<HookEndpointContext, "path"> & { readonly params: HookEndpointContext["params"] }): string => {
  if (path === ROUTES.API.AUTH.SIGN_IN_EMAIL) {
    return AUDIT_LOG.SIGN_IN_METHOD.EMAIL
  }

  if (TWO_FACTOR_PATHS.has(path)) {
    return AUDIT_LOG.SIGN_IN_METHOD.TWO_FACTOR
  }

  return auditLogZodSchemas.callbackParams.parse(params).id
}

const signIn = {
  handler: createAuthMiddleware((ctx) => {
    logSecurityEvent({
      country: requestCountry(ctx.headers),
      event: TWO_FACTOR_PATHS.has(ctx.path) ? LOG_EVENT.SECURITY.TWO_FACTOR : LOG_EVENT.SECURITY.SIGN_IN,
      method: signInMethod(ctx),
      outcome: signInOutcome(ctx.context),
      userId: ctx.context.newSession?.user.id,
    })

    return Promise.resolve()
  }),

  matcher: ({ path }: HookEndpointContext): boolean =>
    path === ROUTES.API.AUTH.SIGN_IN_EMAIL || path === ROUTES.API.AUTH.CALLBACK_PROVIDER || TWO_FACTOR_PATHS.has(path),
}

const adminOutcome = (returned: HookEndpointContext["context"]["returned"]): AuditLog["securityOutcome"] => {
  if (isAPIError(returned) && REFUSAL_STATUSES.has(returned.statusCode)) {
    return AUDIT_LOG.SECURITY_OUTCOME.REFUSED
  }

  return AUDIT_LOG.SECURITY_OUTCOME.FAILURE
}

const actorId = (session: HookEndpointContext["context"]["session"]): string | undefined =>
  auditLogZodSchemas.impersonator.safeParse(session).data?.session.impersonatedBy ?? session?.user.id

const failedAdminAction = {
  handler: createAuthMiddleware((ctx) => {
    logSecurityEvent({
      country: requestCountry(ctx.headers),
      event: LOG_EVENT.SECURITY.ADMIN_ACTION,
      method: ctx.path,
      outcome: adminOutcome(ctx.context.returned),
      userId: actorId(ctx.context.session),
    })

    return Promise.resolve()
  }),

  matcher: ({ context, headers, path }: HookEndpointContext): boolean =>
    Boolean(headers && path?.startsWith(ROUTES.API.AUTH.ADMIN_BASE) && failed(context.returned)),
}

export const securityLogPlugin = () => ({ hooks: { after: [signIn, failedAdminAction] }, id: "security-log" }) satisfies BetterAuthPlugin
