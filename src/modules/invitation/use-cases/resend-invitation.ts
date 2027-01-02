import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { invitationExpiry, issueInvitationToken, unansweredInvitation } from "~/src/modules/invitation/invitation.utils"
import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"
import { sendInvitationEmail } from "~/src/modules/invitation/use-cases/send-invitation-email"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

export const resendInvitation = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...INVITATION.RATE_LIMIT, mutationKey: INVITATION.MUTATION_KEYS.RESEND }), authorized({ user: ["create"] })])
  .validator((input: Invitation["invitationIdInput"]) => invitationZodSchemas.invitationIdInput.parse(input))
  .handler(async ({ context, data }) => {
    const isOpen = and(eq(invitation.id, data.id), unansweredInvitation)

    const open = foundRow(
      await db.select({ email: invitation.email, locale: invitation.locale, role: invitation.role }).from(invitation).where(isOpen),
    )

    const { token, tokenHash } = await issueInvitationToken()
    await sendInvitationEmail({ ...open, inviter: context.auth.user.name, token })
    const sentAt = new Date()
    await db
      .update(invitation)
      .set({ expiresAt: invitationExpiry(sentAt), sentAt, tokenHash })
      .where(isOpen)

    return { email: open.email }
  })

export const resendInvitationMutation = mutationOptions({
  mutationFn: (data: Invitation["invitationIdInput"]) => resendInvitation({ data }),
  mutationKey: INVITATION.MUTATION_KEYS.RESEND,
})
