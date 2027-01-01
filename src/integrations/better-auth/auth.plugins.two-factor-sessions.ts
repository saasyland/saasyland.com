import "@tanstack/react-start/server-only"

import type { BetterAuthPlugin } from "better-auth"
import { createAuthMiddleware } from "better-auth/api"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { endOtherSessions } from "~/src/modules/session/use-cases/end-other-sessions"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

import { ROUTES } from "~/src/routes"

const endOtherSessionsOnTwoFactor = createAuthMiddleware(async (ctx) => {
  const turnedOn = authZodSchemas.twoFactorTurnedOn.safeParse(ctx.context)

  if (turnedOn.success) {
    const ended = await attemptAsync(() => endOtherSessions(turnedOn.data.newSession.session))

    if (ended.ok) {
      return
    }

    logger.error({ error: ended.error, event: LOG_EVENT.AUTH.OTHER_SESSIONS })
  }
})

export const twoFactorSessionsPlugin = () =>
  ({
    hooks: {
      after: [{ handler: endOtherSessionsOnTwoFactor, matcher: ({ path }) => Boolean(path?.startsWith(ROUTES.API.AUTH.TWO_FACTOR)) }],
    },
    id: "two-factor-sessions",
  }) satisfies BetterAuthPlugin
