import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import { invitationExpiry } from "~/src/modules/invitation/invitation.utils"
import { invitationQuery } from "~/src/modules/invitation/use-cases/get-invitation"

import { sha256Hex } from "~/src/lib/crypto/hex"
import { openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

const TOKEN = "b".repeat(INVITATION.TOKEN_LENGTH)
const INVITED = "invitee@example.test"

describe("invitation page loader", () => {
  it("looks up the invitation of a well-formed link before the page renders", async () => {
    const sentAt = new Date()
    await db.insert(invitation).values({
      email: INVITED,
      expiresAt: invitationExpiry(sentAt),
      id: "invitation-loader",
      locale: I18N.DEFAULT_LOCALE,
      role: AUTH.ROLE.CUSTOMER,
      sentAt,
      tokenHash: await sha256Hex(TOKEN),
    })

    const router = await openPage({ path: `${ROUTES.AUTH.INVITE}?token=${TOKEN}` })

    expect(router.options.context.queryClient.getQueryData(invitationQuery({ token: TOKEN }).queryKey)).toStrictEqual({
      invitation: { email: INVITED, role: AUTH.ROLE.CUSTOMER, status: INVITATION.STATUS.PENDING },
    })
  })

  it.each(["", "?token=too-short"])("looks up no invitation for the link %j", async (search) => {
    const router = await openPage({ path: `${ROUTES.AUTH.INVITE}${search}` })

    expect(router.state.matches.map(({ status }) => status)).toStrictEqual(["success", "success", "success"])
    expect(router.options.context.queryClient.getQueryCache().findAll({ queryKey: INVITATION.QUERY_KEYS.DETAIL })).toStrictEqual([])
  })
})
