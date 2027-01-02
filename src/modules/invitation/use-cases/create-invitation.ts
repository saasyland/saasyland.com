import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { invitationExpiry, issueInvitationToken } from "~/src/modules/invitation/invitation.utils"
import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"
import { sendInvitationEmail } from "~/src/modules/invitation/use-cases/send-invitation-email"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"
import { user } from "~/src/modules/user/user.schema"

import { attemptAsync } from "~/src/lib/errors/result"

export const createInvitation = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...INVITATION.RATE_LIMIT, mutationKey: INVITATION.MUTATION_KEYS.CREATE }), authorized({ user: ["create"] })])
  .validator((input: Invitation["createInvitation"]) => invitationZodSchemas.createInvitation.parse(input))
  .handler(async ({ context, data }) => {
    const email = data.email.toLowerCase()

    const [account] = await db.select({ id: user.id }).from(user).where(eq(user.email, email))
    if (account) {
      throw new AppError(ERROR_CODES.CONFLICT)
    }

    const { token, tokenHash } = await issueInvitationToken()
    const sentAt = new Date()
    const id = v7()

    const created = await db
      .insert(invitation)
      .values({
        email,
        expiresAt: invitationExpiry(sentAt),
        id,
        invitedBy: context.auth.user.id,
        locale: data.locale,
        role: data.role,
        sentAt,
        tokenHash,
      })
      .onConflictDoNothing()
      .returning({ id: invitation.id })
    if (created.length === 0) {
      throw new AppError(ERROR_CODES.CONFLICT)
    }

    const sent = await attemptAsync(() =>
      sendInvitationEmail({ email, inviter: context.auth.user.name, locale: data.locale, role: data.role, token }),
    )

    if (sent.ok) {
      await recordRequestAuditEvent({ action: AUDIT_LOG.ACTION.INVITE, actorId: context.auth.user.id, role: data.role, targetId: id })

      return { email }
    }

    await db.delete(invitation).where(eq(invitation.id, id))
    throw sent.error
  })

export const createInvitationMutation = mutationOptions({
  mutationFn: (data: Invitation["createInvitation"]) => createInvitation({ data }),
  mutationKey: INVITATION.MUTATION_KEYS.CREATE,
})
