import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { desc, eq } from "drizzle-orm"
import { alias } from "drizzle-orm/sqlite-core"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import { invitationStatus, unansweredInvitation } from "~/src/modules/invitation/invitation.utils"
import { user } from "~/src/modules/user/user.schema"

export const listInvitations = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ user: ["list"] })])
  .handler(async () => {
    const inviter = alias(user, "inviter")
    const rows = await db
      .select({
        acceptedAt: invitation.acceptedAt,
        email: invitation.email,
        expiresAt: invitation.expiresAt,
        id: invitation.id,
        invitedAt: invitation.createdAt,
        invitedBy: inviter.name,
        revokedAt: invitation.revokedAt,
        role: invitation.role,
        sentAt: invitation.sentAt,
      })
      .from(invitation)
      .leftJoin(inviter, eq(inviter.id, invitation.invitedBy))
      .where(unansweredInvitation)
      .orderBy(desc(invitation.createdAt))
    const now = new Date()

    return rows.map(({ acceptedAt, email, expiresAt, id, invitedAt, invitedBy, revokedAt, role, sentAt }) => ({
      email,
      expiresAt,
      id,
      invitedAt,
      invitedBy,
      role,
      sentAt,
      status: invitationStatus({ acceptedAt, expiresAt, now, revokedAt }),
    }))
  })

export const invitationsQuery = queryOptions({ queryFn: () => listInvitations(), queryKey: INVITATION.QUERY_KEYS.LIST })
