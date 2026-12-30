import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin, HookEndpointContext } from "better-auth"
import { createAuthMiddleware, isAPIError } from "better-auth/api"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import type { Country } from "~/src/modules/_core/types/country"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"
import type { User } from "~/src/modules/user/user.types"

import { logger } from "~/src/lib/errors/logger"

import { ROUTES } from "~/src/routes"

type SecurityOutcome = (typeof AUDIT_LOG.SECURITY_OUTCOME)[keyof typeof AUDIT_LOG.SECURITY_OUTCOME]

export const logSecurityEvent = ({
  event,
  ...details
}: {
  readonly country: Country["code"] | undefined
  readonly event: (typeof LOG_EVENT.SECURITY)[keyof typeof LOG_EVENT.SECURITY]
  readonly method?: string
  readonly outcome: SecurityOutcome
  readonly reason?: string
  readonly userId: User["select"]["id"] | undefined
}): void => {
  if (details.outcome === AUDIT_LOG.SECURITY_OUTCOME.SUCCESS) {
    logger.info({ details, event })

    return
  }

  logger.warn({ details, event })
}

const TWO_FACTOR_PATHS = new Set<string | undefined>([
  ROUTES.API.AUTH.TWO_FACTOR_VERIFY_BACKUP_CODE,
  ROUTES.API.AUTH.TWO_FACTOR_VERIFY_OTP,
  ROUTES.API.AUTH.TWO_FACTOR_VERIFY_TOTP,
])

const ADMIN_WRITE_PATHS = new Set<string | undefined>([
  ROUTES.API.AUTH.ADMIN_BAN_USER,
  ROUTES.API.AUTH.ADMIN_CREATE_USER,
  ROUTES.API.AUTH.ADMIN_IMPERSONATE_USER,
  ROUTES.API.AUTH.ADMIN_REMOVE_USER,
  ROUTES.API.AUTH.ADMIN_REVOKE_USER_SESSION,
  ROUTES.API.AUTH.ADMIN_REVOKE_USER_SESSIONS,
  ROUTES.API.AUTH.ADMIN_SET_ROLE,
  ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD,
  ROUTES.API.AUTH.ADMIN_STOP_IMPERSONATING,
  ROUTES.API.AUTH.ADMIN_UNBAN_USER,
  ROUTES.API.AUTH.ADMIN_UPDATE_USER,
])

const REFUSAL_STATUSES = new Set<number>([HTTP.STATUS.FORBIDDEN, HTTP.STATUS.UNAUTHORIZED])

const failed = (returned: HookEndpointContext["context"]["returned"]): boolean =>
  isAPIError(returned) && returned.statusCode >= HTTP.STATUS.BAD_REQUEST

const redirectsWithError = (returned: HookEndpointContext["context"]["returned"]): boolean =>
  isAPIError(returned) && auditLogZodSchemas.errorRedirect.safeParse(new Headers(returned.headers).get("location")).success

const signInOutcome = ({ newSession, returned }: HookEndpointContext["context"]): SecurityOutcome => {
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

const adminOutcome = (returned: HookEndpointContext["context"]["returned"]): SecurityOutcome => {
  if (isAPIError(returned) && REFUSAL_STATUSES.has(returned.statusCode)) {
    return AUDIT_LOG.SECURITY_OUTCOME.REFUSED
  }

  return failed(returned) ? AUDIT_LOG.SECURITY_OUTCOME.FAILURE : AUDIT_LOG.SECURITY_OUTCOME.SUCCESS
}

const actorId = (session: HookEndpointContext["context"]["session"]): string | undefined =>
  auditLogZodSchemas.impersonator.safeParse(session).data?.session.impersonatedBy ?? session?.user.id

const adminAction = {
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
  matcher: ({ path }: HookEndpointContext): boolean => ADMIN_WRITE_PATHS.has(path),
}

export const securityLogPlugin = () =>
  ({ hooks: { after: [signIn, adminAction] }, id: AUDIT_LOG.SECURITY_LOG_PLUGIN_ID }) satisfies BetterAuthPlugin
