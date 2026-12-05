import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin, HookEndpointContext } from "better-auth"
import { createAuthMiddleware, isAPIError } from "better-auth/api"
import * as zod from "zod"

import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { countryCodeField } from "~/src/modules/_core/utils/zod-fields"
import { AUDIT_LOG_ACTION, type AuditLogAction } from "~/src/modules/audit-log/audit-log.constants"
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

const SELF_DELETION_PATHS = new Set<string | undefined>([ROUTES.API.AUTH.DELETE_USER, ROUTES.API.AUTH.DELETE_USER_CALLBACK])

const requestCountry = (headers: Headers | undefined) => countryCodeField.safeParse(new Headers(headers).get(COUNTRY_HEADER)).data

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

const banDetails = (banReason: string | undefined, { banExpires }: zod.output<typeof userSchema>): AuditDetails => ({
  banExpiresAt: banExpires,
  banReason,
})

const adminAction = (
  action: AuditLogAction,
  matches: (context: HookEndpointContext) => boolean,
  details: (call: AuditedCall) => AuditDetails = () => ({}),
) => ({
  handler: createAuthMiddleware(async (ctx) => {
    await recordAuditEvent({
      ...details(ctx),
      action,
      actorId: signedInSchema.parse(ctx.context.session).user.id,
      country: requestCountry(ctx.headers),
      targetId: targetSchema.parse(ctx.body).userId,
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

export const auditLogPlugin = () =>
  ({
    hooks: {
      after: [
        adminAction(AUDIT_LOG_ACTION.BAN, calls(ROUTES.API.AUTH.ADMIN_BAN_USER), ({ body, context }) =>
          banDetails(banSchema.parse(body).banReason, userResultSchema.parse(context.returned).user),
        ),
        adminAction(AUDIT_LOG_ACTION.BAN, setsBanned(true), ({ body, context }) =>
          banDetails(updatedBanSchema.parse(body).data.banReason, userSchema.parse(context.returned)),
        ),
        adminAction(AUDIT_LOG_ACTION.UNBAN, calls(ROUTES.API.AUTH.ADMIN_UNBAN_USER)),
        adminAction(AUDIT_LOG_ACTION.UNBAN, setsBanned(false)),
        adminAction(AUDIT_LOG_ACTION.SET_ROLE, calls(ROUTES.API.AUTH.ADMIN_SET_ROLE), ({ context }) => ({
          role: userResultSchema.parse(context.returned).user.role,
        })),
        adminAction(AUDIT_LOG_ACTION.SET_ROLE, setsRole, ({ context }) => ({ role: userSchema.parse(context.returned).role })),
        adminAction(AUDIT_LOG_ACTION.IMPERSONATE, calls(ROUTES.API.AUTH.ADMIN_IMPERSONATE_USER)),
        stopImpersonating,
        adminAction(AUDIT_LOG_ACTION.DELETE, calls(ROUTES.API.AUTH.ADMIN_REMOVE_USER)),
        selfDeletion,
      ],
    },
    id: PLUGIN_ID,
  }) satisfies BetterAuthPlugin
