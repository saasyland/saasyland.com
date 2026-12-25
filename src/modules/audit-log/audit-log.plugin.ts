import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin, GenericEndpointContext, HookEndpointContext } from "better-auth"
import { createAuthMiddleware, isAPIError } from "better-auth/api"
import * as zod from "zod"

import { requestCountry } from "~/src/modules/_core/utils/country"
import { AUDITED_PROFILE_FIELDS, AUDIT_LOG_ACTION, type AuditLogAction } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import { recordAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"

import { ROUTES } from "~/src/routes"

const PLUGIN_ID = "audit-log"

type AuditDetails = Pick<AuditLog["event"], "banExpiresAt" | "banReason" | "role">

interface AuditedCall {
  readonly body: unknown
  readonly context: { readonly returned?: unknown }
}

const signedInSchema = zod.object({ user: zod.object({ id: zod.string() }) })
const impersonationSchema = signedInSchema.extend({ session: zod.object({ impersonatedBy: zod.string() }) })
const targetSchema = zod.object({ userId: zod.string() })
const banSchema = targetSchema.extend({ banReason: zod.string().optional() })
const updateSchema = targetSchema.extend({ data: zod.record(zod.string(), zod.unknown()) })
const updatedBanSchema = zod.object({ data: zod.object({ banReason: zod.string().optional() }) })
const userSchema = zod.object({ banExpires: zod.date().nullable(), role: zod.string() })
const userResultSchema = zod.object({ user: userSchema })
const createdUserSchema = zod.object({ user: zod.object({ id: zod.string() }) })
const endedSessionSchema = zod.object({ expiresAt: zod.date(), impersonatedBy: zod.string().nullable(), userId: zod.string() })

const SELF_DELETION_PATHS = new Set<string | undefined>([ROUTES.API.AUTH.DELETE_USER, ROUTES.API.AUTH.DELETE_USER_CALLBACK])

const succeeded = ({ context }: HookEndpointContext): boolean => !isAPIError(context.returned)

const calls =
  (path: string) =>
  (context: HookEndpointContext): boolean =>
    context.path === path

const updatedFields = ({ body, path }: HookEndpointContext): Readonly<Record<string, unknown>> =>
  path === ROUTES.API.AUTH.ADMIN_UPDATE_USER ? updateSchema.parse(body).data : {}

const setsBanned =
  (banned: boolean) =>
  (context: HookEndpointContext): boolean =>
    updatedFields(context)["banned"] === banned

const setsRole = (context: HookEndpointContext): boolean => Object.hasOwn(updatedFields(context), "role")

const updatesProfile = (context: HookEndpointContext): boolean =>
  AUDITED_PROFILE_FIELDS.some((field) => Object.hasOwn(updatedFields(context), field))

const banDetails = ({
  banReason,
  user: { banExpires },
}: {
  readonly banReason: string | undefined
  readonly user: zod.output<typeof userSchema>
}): AuditDetails => ({
  banExpiresAt: banExpires,
  banReason,
})

const bodyTarget = ({ body }: AuditedCall): string => targetSchema.parse(body).userId

const createdTarget = ({ context }: AuditedCall): string => createdUserSchema.parse(context.returned).user.id

const adminAction = ({
  action,
  details = () => ({}),
  matches,
  target = bodyTarget,
}: {
  readonly action: AuditLogAction
  readonly details?: (call: AuditedCall) => AuditDetails
  readonly matches: (context: HookEndpointContext) => boolean
  readonly target?: (call: AuditedCall) => string
}) => ({
  handler: createAuthMiddleware(async (ctx) => {
    await recordAuditEvent({
      ...details(ctx),
      action,
      actorId: signedInSchema.parse(ctx.context.session).user.id,
      country: requestCountry(ctx.headers),
      targetId: target(ctx),
    })
  }),

  matcher: (context: HookEndpointContext): boolean => succeeded(context) && matches(context),
})

const stopImpersonating = {
  handler: createAuthMiddleware(async (ctx) => {
    const { session, user } = impersonationSchema.parse(ctx.context.session)

    await recordAuditEvent({
      action: AUDIT_LOG_ACTION.STOP_IMPERSONATING,
      actorId: session.impersonatedBy,
      country: requestCountry(ctx.headers),
      targetId: user.id,
    })
  }),

  matcher: (context: HookEndpointContext): boolean => succeeded(context) && calls(ROUTES.API.AUTH.ADMIN_STOP_IMPERSONATING)(context),
}

const selfDeletion = {
  handler: createAuthMiddleware(async (ctx) => {
    const { user } = signedInSchema.parse(ctx.context.session)
    if ((await ctx.context.internalAdapter.findUserById(user.id)) !== null) {
      return
    }

    await recordAuditEvent({ action: AUDIT_LOG_ACTION.DELETE, actorId: user.id, country: requestCountry(ctx.headers), targetId: user.id })
  }),

  matcher: ({ context, path }: HookEndpointContext): boolean => SELF_DELETION_PATHS.has(path) && context.session !== null,
}

const sessionEnded = async (ended: unknown, context: GenericEndpointContext | null): Promise<void> => {
  if (context) {
    const { expiresAt, impersonatedBy, userId } = endedSessionSchema.parse(ended)
    const country = requestCountry(context.headers)

    if (context.path === ROUTES.API.AUTH.ADMIN_REVOKE_USER_SESSION) {
      const actorId = signedInSchema.parse(context.context.session).user.id
      await recordAuditEvent({ action: AUDIT_LOG_ACTION.REVOKE_SESSION, actorId, country, targetId: userId })
    }

    if (impersonatedBy !== null && context.path !== ROUTES.API.AUTH.ADMIN_STOP_IMPERSONATING && expiresAt > new Date()) {
      await recordAuditEvent({ action: AUDIT_LOG_ACTION.STOP_IMPERSONATING, actorId: impersonatedBy, country, targetId: userId })
    }
  }
}

export const auditLogPlugin = () =>
  ({
    hooks: {
      after: [
        adminAction({ action: AUDIT_LOG_ACTION.CREATE, matches: calls(ROUTES.API.AUTH.ADMIN_CREATE_USER), target: createdTarget }),
        adminAction({ action: AUDIT_LOG_ACTION.UPDATE, matches: updatesProfile }),
        adminAction({ action: AUDIT_LOG_ACTION.SET_PASSWORD, matches: calls(ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD) }),
        adminAction({ action: AUDIT_LOG_ACTION.REVOKE_SESSIONS, matches: calls(ROUTES.API.AUTH.ADMIN_REVOKE_USER_SESSIONS) }),
        adminAction({
          action: AUDIT_LOG_ACTION.BAN,

          details: ({ body, context }) =>
            banDetails({ banReason: banSchema.parse(body).banReason, user: userResultSchema.parse(context.returned).user }),

          matches: calls(ROUTES.API.AUTH.ADMIN_BAN_USER),
        }),
        adminAction({
          action: AUDIT_LOG_ACTION.BAN,

          details: ({ body, context }) =>
            banDetails({ banReason: updatedBanSchema.parse(body).data.banReason, user: userSchema.parse(context.returned) }),

          matches: setsBanned(true),
        }),
        adminAction({ action: AUDIT_LOG_ACTION.UNBAN, matches: calls(ROUTES.API.AUTH.ADMIN_UNBAN_USER) }),
        adminAction({ action: AUDIT_LOG_ACTION.UNBAN, matches: setsBanned(false) }),
        adminAction({
          action: AUDIT_LOG_ACTION.SET_ROLE,

          details: ({ context }) => ({
            role: userResultSchema.parse(context.returned).user.role,
          }),

          matches: calls(ROUTES.API.AUTH.ADMIN_SET_ROLE),
        }),
        adminAction({
          action: AUDIT_LOG_ACTION.SET_ROLE,
          details: ({ context }) => ({ role: userSchema.parse(context.returned).role }),
          matches: setsRole,
        }),
        adminAction({ action: AUDIT_LOG_ACTION.IMPERSONATE, matches: calls(ROUTES.API.AUTH.ADMIN_IMPERSONATE_USER) }),
        stopImpersonating,
        adminAction({ action: AUDIT_LOG_ACTION.DELETE, matches: calls(ROUTES.API.AUTH.ADMIN_REMOVE_USER) }),
        selfDeletion,
      ],
    },
    id: PLUGIN_ID,
    init: () => ({ options: { databaseHooks: { session: { delete: { after: sessionEnded } } } } }),
  }) satisfies BetterAuthPlugin
