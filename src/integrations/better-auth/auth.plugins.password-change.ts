import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin } from "better-auth"
import { createAuthMiddleware } from "better-auth/api"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { sendPasswordChangedEmail } from "~/src/modules/account/use-cases/send-password-changed-email"

import { ROUTES } from "~/src/routes"

const notifyPasswordChange = createAuthMiddleware(async (ctx) => {
  const response = authZodSchemas.passwordChangeResponse.safeParse(ctx.context.returned)

  if (response.success) {
    await ctx.context.runInBackgroundOrAwait(sendPasswordChangedEmail({ user: response.data.user }))
  }
})

const endSessionsAfterAdminPasswordReset = createAuthMiddleware(async (ctx) => {
  const reset = authZodSchemas.userTarget.safeParse(ctx.body)

  if (reset.success && authZodSchemas.adminPasswordResetResponse.safeParse(ctx.context.returned).success) {
    const target = await ctx.context.internalAdapter.findUserById(reset.data.userId)

    if (target) {
      await ctx.context.internalAdapter.deleteUserSessions(target.id)
      await ctx.context.runInBackgroundOrAwait(sendPasswordChangedEmail({ callbackURL: ROUTES.AUTH.CALLBACK, user: target }))
    }
  }
})

export const passwordChangePlugin = () =>
  ({
    hooks: {
      after: [
        { handler: notifyPasswordChange, matcher: ({ path }) => path === ROUTES.API.AUTH.CHANGE_PASSWORD },
        { handler: endSessionsAfterAdminPasswordReset, matcher: ({ path }) => path === ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD },
      ],
    },
    id: "password-change",
  }) satisfies BetterAuthPlugin
