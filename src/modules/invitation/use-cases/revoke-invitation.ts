import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { unansweredInvitation } from "~/src/modules/invitation/invitation.utils"
import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"

export const revokeInvitation = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ user: ["create"] })])
  .validator((input: Invitation["invitationIdInput"]) => invitationZodSchemas.invitationIdInput.parse(input))
  .handler(async ({ context, data }) => {
    const rows = await db
      .update(invitation)
      .set({ revokedAt: new Date(), revokedBy: context.auth.user.id })
      .where(and(eq(invitation.id, data.id), unansweredInvitation))
      .returning({ email: invitation.email })
    const revoked = foundRow(rows)

    await recordRequestAuditEvent({ action: AUDIT_LOG.ACTION.REVOKE_INVITATION, actorId: context.auth.user.id, targetId: data.id })

    return revoked
  })

export const revokeInvitationMutation = mutationOptions({
  mutationFn: (data: Invitation["invitationIdInput"]) => revokeInvitation({ data }),
  mutationKey: INVITATION.MUTATION_KEYS.REVOKE,
})
