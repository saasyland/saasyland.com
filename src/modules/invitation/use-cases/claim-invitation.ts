import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { openInvitation } from "~/src/modules/invitation/invitation.utils"
import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"
import { user } from "~/src/modules/user/user.schema"

import { sha256Hex } from "~/src/lib/crypto/hex"

export const claimInvitation = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.TOKEN, mutationKey: INVITATION.MUTATION_KEYS.CLAIM }), signedIn])
  .validator((input: Invitation["tokenInput"]) => invitationZodSchemas.tokenInput.parse(input))
  .handler(async ({ context, data }) => {
    const acceptedAt = new Date()
    const tokenHash = await sha256Hex(data.token)
    const email = context.auth.user.email.toLowerCase()
    const userId = context.auth.user.id

    const invitations = await db
      .update(invitation)
      .set({ acceptedAt, acceptedBy: userId })
      .where(and(openInvitation({ now: acceptedAt, tokenHash }), eq(invitation.email, email)))
      .returning({ role: invitation.role })
    const { role } = foundRow(invitations)

    const ownAccount = eq(user.id, userId)
    const withDefaultRole = and(ownAccount, eq(user.role, AUTH.DEFAULT_ROLE))
    const [, accounts] = await db.batch([
      db.update(user).set({ role }).where(withDefaultRole),
      db.update(user).set({ emailVerified: true }).where(ownAccount).returning({ role: user.role }),
    ])
    await auth.api.getSession({ headers: context.requestHeaders, query: { disableCookieCache: true } })

    return foundRow(accounts)
  })

export const claimInvitationMutation = mutationOptions({
  mutationFn: (data: Invitation["tokenInput"]) => claimInvitation({ data }),
  mutationKey: INVITATION.MUTATION_KEYS.CLAIM,
})
