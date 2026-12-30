import "@tanstack/react-start/server-only"

import type { BetterAuthOptions, BetterAuthPlugin, HookEndpointContext } from "better-auth"
import { createAuthMiddleware, isAPIError } from "better-auth/api"
import type * as zod from "zod"

import { requestCountry } from "~/src/modules/_core/utils/country"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"
import { recordAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"

import { ROUTES } from "~/src/routes"

const SELF_DELETION_PATHS = new Set<string | undefined>([ROUTES.API.AUTH.DELETE_USER, ROUTES.API.AUTH.DELETE_USER_CALLBACK])

const succeeded = ({ context }: HookEndpointContext): boolean => !isAPIError(context.returned)

const calls =
  (path: string) =>
  (context: HookEndpointContext): boolean =>
    context.path === path

const updatedFields = ({ body, path }: HookEndpointContext): Partial<zod.output<typeof auditLogZodSchemas.updateUser>["data"]> =>
  path === ROUTES.API.AUTH.ADMIN_UPDATE_USER ? auditLogZodSchemas.updateUser.parse(body).data : {}

const setsBanned =
  (banned: boolean) =>
  (context: HookEndpointContext): boolean =>
    updatedFields(context).banned === banned

const setsRole = (context: HookEndpointContext): boolean => Object.hasOwn(updatedFields(context), "role")

const updatesProfile = (context: HookEndpointContext): boolean =>
  AUDIT_LOG.AUDITED_PROFILE_FIELDS.some((field) => Object.hasOwn(updatedFields(context), field))

const banDetails = ({
  banReason,
  user: { banExpires },
}: {
  readonly banReason: string | undefined
  readonly user: zod.output<typeof auditLogZodSchemas.auditedUser>
}) => ({
  banExpiresAt: banExpires,
  banReason,
})

const bodyTarget = ({ body }: Pick<HookEndpointContext, "body">): string => auditLogZodSchemas.target.parse(body).userId

const createdTarget = ({ context }: Pick<HookEndpointContext, "context">): string =>
  auditLogZodSchemas.withUser.parse(context.returned).user.id

const adminAction = ({
  action,
  details = () => ({}),
  matches,
  target = bodyTarget,
}: {
  readonly action: AuditLog["select"]["action"]
  readonly details?: (call: Pick<HookEndpointContext, "body" | "context">) => Pick<AuditLog["event"], "banExpiresAt" | "banReason" | "role">
  readonly matches: (context: HookEndpointContext) => boolean
  readonly target?: (call: Pick<HookEndpointContext, "body" | "context">) => string
}) => ({
  handler: createAuthMiddleware(async (ctx) => {
    await recordAuditEvent({
      ...details(ctx),
      action,
      actorId: auditLogZodSchemas.withUser.parse(ctx.context.session).user.id,
      country: requestCountry(ctx.headers),
      targetId: target(ctx),
    })
  }),
  matcher: (context: HookEndpointContext): boolean => succeeded(context) && matches(context),
})

const stopImpersonating = {
  handler: createAuthMiddleware(async (ctx) => {
    const { session, user } = auditLogZodSchemas.impersonation.parse(ctx.context.session)

    await recordAuditEvent({
      action: AUDIT_LOG.ACTION.STOP_IMPERSONATING,
      actorId: session.impersonatedBy,
      country: requestCountry(ctx.headers),
      targetId: user.id,
    })
  }),
  matcher: (context: HookEndpointContext): boolean => succeeded(context) && calls(ROUTES.API.AUTH.ADMIN_STOP_IMPERSONATING)(context),
}

const selfDeletion = {
  handler: createAuthMiddleware(async (ctx) => {
    const { user } = auditLogZodSchemas.withUser.parse(ctx.context.session)
    if (await ctx.context.internalAdapter.findUserById(user.id)) {
      return
    }

    await recordAuditEvent({ action: AUDIT_LOG.ACTION.DELETE, actorId: user.id, country: requestCountry(ctx.headers), targetId: user.id })
  }),
  matcher: ({ context, path }: HookEndpointContext): boolean => SELF_DELETION_PATHS.has(path) && Boolean(context.session),
}

const databaseHooks: BetterAuthOptions["databaseHooks"] = {
  session: {
    delete: {
      after: async (ended, context) => {
        if (context) {
          const { expiresAt, impersonatedBy, userId } = auditLogZodSchemas.endedSession.parse(ended)
          const country = requestCountry(context.headers)

          if (context.path === ROUTES.API.AUTH.ADMIN_REVOKE_USER_SESSION) {
            const actorId = auditLogZodSchemas.withUser.parse(context.context.session).user.id
            await recordAuditEvent({ action: AUDIT_LOG.ACTION.REVOKE_SESSION, actorId, country, targetId: userId })
          }

          if (impersonatedBy && context.path !== ROUTES.API.AUTH.ADMIN_STOP_IMPERSONATING && expiresAt > new Date()) {
            await recordAuditEvent({ action: AUDIT_LOG.ACTION.STOP_IMPERSONATING, actorId: impersonatedBy, country, targetId: userId })
          }
        }
      },
    },
  },
}

export const auditLogPlugin = () =>
  ({
    hooks: {
      after: [
        adminAction({ action: AUDIT_LOG.ACTION.CREATE, matches: calls(ROUTES.API.AUTH.ADMIN_CREATE_USER), target: createdTarget }),
        adminAction({ action: AUDIT_LOG.ACTION.UPDATE, matches: updatesProfile }),
        adminAction({ action: AUDIT_LOG.ACTION.SET_PASSWORD, matches: calls(ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD) }),
        adminAction({ action: AUDIT_LOG.ACTION.REVOKE_SESSIONS, matches: calls(ROUTES.API.AUTH.ADMIN_REVOKE_USER_SESSIONS) }),
        adminAction({
          action: AUDIT_LOG.ACTION.BAN,

          details: ({ body, context }) =>
            banDetails({
              banReason: auditLogZodSchemas.ban.parse(body).banReason,
              user: auditLogZodSchemas.withAuditedUser.parse(context.returned).user,
            }),

          matches: calls(ROUTES.API.AUTH.ADMIN_BAN_USER),
        }),
        adminAction({
          action: AUDIT_LOG.ACTION.BAN,

          details: ({ body, context }) =>
            banDetails({
              banReason: auditLogZodSchemas.updatedBan.parse(body).data.banReason,
              user: auditLogZodSchemas.auditedUser.parse(context.returned),
            }),

          matches: setsBanned(true),
        }),
        adminAction({ action: AUDIT_LOG.ACTION.UNBAN, matches: calls(ROUTES.API.AUTH.ADMIN_UNBAN_USER) }),
        adminAction({ action: AUDIT_LOG.ACTION.UNBAN, matches: setsBanned(false) }),
        adminAction({
          action: AUDIT_LOG.ACTION.SET_ROLE,

          details: ({ context }) => ({
            role: auditLogZodSchemas.withAuditedUser.parse(context.returned).user.role,
          }),

          matches: calls(ROUTES.API.AUTH.ADMIN_SET_ROLE),
        }),
        adminAction({
          action: AUDIT_LOG.ACTION.SET_ROLE,
          details: ({ context }) => ({ role: auditLogZodSchemas.auditedUser.parse(context.returned).role }),
          matches: setsRole,
        }),
        adminAction({ action: AUDIT_LOG.ACTION.IMPERSONATE, matches: calls(ROUTES.API.AUTH.ADMIN_IMPERSONATE_USER) }),
        stopImpersonating,
        adminAction({ action: AUDIT_LOG.ACTION.DELETE, matches: calls(ROUTES.API.AUTH.ADMIN_REMOVE_USER) }),
        selfDeletion,
      ],
    },
    id: AUDIT_LOG.PLUGIN_ID,
    init: () => ({ options: { databaseHooks } }),
  }) satisfies BetterAuthPlugin
