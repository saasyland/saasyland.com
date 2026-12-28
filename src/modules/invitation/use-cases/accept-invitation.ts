import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { openInvitation } from "~/src/modules/invitation/invitation.utils"
import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"

import { sha256Hex } from "~/src/lib/crypto/hex"

export const acceptInvitation = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.TOKEN, mutationKey: INVITATION.MUTATION_KEYS.ACCEPT })])
  .validator((input: Invitation["acceptInvitation"]) => invitationZodSchemas.acceptInvitation.parse(input))
  .handler(async ({ context, data }) => {
    const open = await db
      .select({ id: invitation.id })
      .from(invitation)
      .where(openInvitation({ now: new Date(), tokenHash: await sha256Hex(data.token) }))
    if (open.length === 0) {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    return auth.api.acceptInvitation({ body: data, headers: context.requestHeaders })
  })

export const acceptInvitationMutation = mutationOptions({
  mutationFn: (data: Invitation["acceptInvitation"]) => acceptInvitation({ data }),
  mutationKey: INVITATION.MUTATION_KEYS.ACCEPT,
})
