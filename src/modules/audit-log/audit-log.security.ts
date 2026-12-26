import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin, HookEndpointContext } from "better-auth"
import { createAuthMiddleware, isAPIError } from "better-auth/api"
import * as zod from "zod"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import type { CountryCode } from "~/src/modules/_core/constants/country"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { SECURITY_LOG_PLUGIN_ID, SECURITY_OUTCOME, SIGN_IN_METHOD } from "~/src/modules/audit-log/audit-log.constants"

import { logger } from "~/src/lib/errors/logger"

import { ROUTES } from "~/src/routes"

type SecurityEvent = (typeof LOG_EVENT.SECURITY)[keyof typeof LOG_EVENT.SECURITY]
type SecurityOutcome = (typeof SECURITY_OUTCOME)[keyof typeof SECURITY_OUTCOME]

interface SecurityLogEntry {
  readonly country: CountryCode | undefined
  readonly event: SecurityEvent
  readonly method?: string
  readonly outcome: SecurityOutcome
  readonly reason?: string
  readonly userId: string | undefined
}

export const logSecurityEvent = ({ event, ...details }: SecurityLogEntry): void => {
  if (details.outcome === SECURITY_OUTCOME.SUCCESS) {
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

const REFUSAL_STATUSES = new Set<number>([HTTP_STATUS.FORBIDDEN, HTTP_STATUS.UNAUTHORIZED])

const impersonatorSchema = zod.object({ session: zod.object({ impersonatedBy: zod.string() }) })

const failed = (returned: unknown): boolean => isAPIError(returned) && returned.statusCode >= HTTP_STATUS.BAD_REQUEST

const errorRedirectSchema = zod.string().regex(/[?&]error=/u)

const redirectsWithError = (returned: unknown): boolean =>
  isAPIError(returned) && errorRedirectSchema.safeParse(new Headers(returned.headers).get("location")).success

const signInOutcome = ({ newSession, returned }: HookEndpointContext["context"]): SecurityOutcome => {
  if (newSession) {
    return SECURITY_OUTCOME.SUCCESS
  }

  if (failed(returned) || redirectsWithError(returned)) {
    return SECURITY_OUTCOME.FAILURE
  }

  return SECURITY_OUTCOME.CHALLENGED
}

const callbackParamsSchema = zod.object({ id: zod.string() })

interface SignInCall extends Pick<HookEndpointContext, "path"> {
  readonly params: unknown
}

const signInMethod = ({ params, path }: SignInCall): string => {
  if (path === ROUTES.API.AUTH.SIGN_IN_EMAIL) {
    return SIGN_IN_METHOD.EMAIL
  }

  if (TWO_FACTOR_PATHS.has(path)) {
    return SIGN_IN_METHOD.TWO_FACTOR
  }

  return callbackParamsSchema.parse(params).id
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

const adminOutcome = (returned: unknown): SecurityOutcome => {
  if (isAPIError(returned) && REFUSAL_STATUSES.has(returned.statusCode)) {
    return SECURITY_OUTCOME.REFUSED
  }

  return failed(returned) ? SECURITY_OUTCOME.FAILURE : SECURITY_OUTCOME.SUCCESS
}

const actorId = (session: HookEndpointContext["context"]["session"]): string | undefined =>
  impersonatorSchema.safeParse(session).data?.session.impersonatedBy ?? session?.user.id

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

export const securityLogPlugin = () => ({ hooks: { after: [signIn, adminAction] }, id: SECURITY_LOG_PLUGIN_ID }) satisfies BetterAuthPlugin
