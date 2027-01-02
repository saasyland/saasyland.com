import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { withAuthErrors } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { openInvitation } from "~/src/modules/invitation/invitation.utils"
import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

import { sha256Hex } from "~/src/lib/crypto/hex"

export const acceptInvitation = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.TOKEN, mutationKey: INVITATION.MUTATION_KEYS.ACCEPT }), withAuthErrors])
  .validator((input: Invitation["acceptInvitation"]) => invitationZodSchemas.acceptInvitation.parse(input))
  .handler(async ({ context, data: { name, password, token } }) => {
    const open = openInvitation({ now: new Date(), tokenHash: await sha256Hex(token) })
    const invitations = await db.select({ email: invitation.email, role: invitation.role }).from(invitation).where(open)
    const { email, role } = foundRow(invitations)

    const { user } = await auth.api.createUser({ body: { data: { emailVerified: true }, email, name, password, role } })
    const [accepted] = await db
      .update(invitation)
      .set({ acceptedAt: new Date(), acceptedBy: user.id })
      .where(open)
      .returning({ id: invitation.id })

    if (accepted) {
      await auth.api.signInEmail({ body: { email, password }, headers: context.requestHeaders })

      return { role }
    }

    const { internalAdapter } = await auth.$context
    await internalAdapter.deleteUser(user.id)
    throw new AppError(ERROR_CODES.NOT_FOUND)
  })

export const acceptInvitationMutation = mutationOptions({
  mutationFn: (data: Invitation["acceptInvitation"]) => acceptInvitation({ data }),
  mutationKey: INVITATION.MUTATION_KEYS.ACCEPT,
})
