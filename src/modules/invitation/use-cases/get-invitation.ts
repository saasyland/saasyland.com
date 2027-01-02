import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { invitationStatus } from "~/src/modules/invitation/invitation.utils"
import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"

import { sha256Hex } from "~/src/lib/crypto/hex"
import { withRequest } from "~/src/lib/http/with-request"

export const getInvitation = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRequest])
  .validator((input: Invitation["tokenInput"]) => invitationZodSchemas.tokenInput.parse(input))
  .handler(async ({ data }) => {
    const [row] = await db
      .select({
        acceptedAt: invitation.acceptedAt,
        email: invitation.email,
        expiresAt: invitation.expiresAt,
        revokedAt: invitation.revokedAt,
        role: invitation.role,
      })
      .from(invitation)
      .where(eq(invitation.tokenHash, await sha256Hex(data.token)))
    if (row) {
      return { invitation: { email: row.email, role: row.role, status: invitationStatus({ ...row, now: new Date() }) } }
    }

    return { invitation: undefined }
  })

export const invitationQuery = ({ token }: Invitation["tokenInput"]) =>
  queryOptions({
    meta: { public: true },
    queryFn: () => getInvitation({ data: { token } }),
    queryKey: [...INVITATION.QUERY_KEYS.DETAIL, token],
  })
