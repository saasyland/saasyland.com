import "@tanstack/react-start/server-only"

import type { BetterAuthOptions, BetterAuthPlugin } from "better-auth"
import { createAuthMiddleware, isAPIError } from "better-auth/api"

import { requestCountry } from "~/src/modules/_core/utils/country"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"
import { recordAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"

import { ROUTES } from "~/src/routes"

const ADMIN_ACTIONS = new Map<string | undefined, (typeof AUDIT_LOG.ACTIONS)[number]>([
  [ROUTES.API.AUTH.ADMIN_BAN_USER, AUDIT_LOG.ACTION.BAN],
  [ROUTES.API.AUTH.ADMIN_IMPERSONATE_USER, AUDIT_LOG.ACTION.IMPERSONATE],
  [ROUTES.API.AUTH.ADMIN_REVOKE_USER_SESSIONS, AUDIT_LOG.ACTION.REVOKE_SESSIONS],
  [ROUTES.API.AUTH.ADMIN_SET_ROLE, AUDIT_LOG.ACTION.SET_ROLE],
  [ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD, AUDIT_LOG.ACTION.SET_PASSWORD],
  [ROUTES.API.AUTH.ADMIN_UNBAN_USER, AUDIT_LOG.ACTION.UNBAN],
  [ROUTES.API.AUTH.ADMIN_UPDATE_USER, AUDIT_LOG.ACTION.UPDATE],
])

const recordAdminAction = createAuthMiddleware(async ({ body, context: { returned, session }, headers, path }) => {
  const { banReason, role, userId } = auditLogZodSchemas.adminRequest.parse(body)
  const { action, actor } = auditLogZodSchemas.adminCall.parse({ action: ADMIN_ACTIONS.get(path), actor: session })
  const temporaryBan = auditLogZodSchemas.temporaryBan.safeParse({ action, returned }).data

  await recordAuditEvent({
    action,
    actorId: actor.user.id,
    banExpiresAt: temporaryBan?.returned.user.banExpires,
    banReason,
    country: requestCountry(headers),
    role,
    targetId: userId,
  })
})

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

          if (impersonatedBy && expiresAt > new Date()) {
            await recordAuditEvent({ action: AUDIT_LOG.ACTION.STOP_IMPERSONATING, actorId: impersonatedBy, country, targetId: userId })
          }
        }
      },
    },
  },
  user: {
    create: {
      after: async (created, context) => {
        if (context?.path === ROUTES.API.AUTH.ADMIN_CREATE_USER && context.context.session) {
          await recordAuditEvent({
            action: AUDIT_LOG.ACTION.CREATE,
            actorId: context.context.session.user.id,
            country: requestCountry(context.headers),
            targetId: created.id,
          })
        }
      },
    },
    delete: {
      after: async (deleted, context) => {
        if (context?.context.session) {
          await recordAuditEvent({
            action: AUDIT_LOG.ACTION.DELETE,
            actorId: context.context.session.user.id,
            country: requestCountry(context.headers),
            targetId: deleted.id,
          })
        }
      },
    },
  },
}

export const auditLogPlugin = () =>
  ({
    hooks: {
      after: [{ handler: recordAdminAction, matcher: ({ context, path }) => ADMIN_ACTIONS.has(path) && !isAPIError(context.returned) }],
    },
    id: "audit-log",
    init: () => ({ options: { databaseHooks } }),
  }) satisfies BetterAuthPlugin
