import { sql } from "drizzle-orm"
import { getTableConfig } from "drizzle-orm/sqlite-core"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import { invitationStatus } from "~/src/modules/invitation/invitation.utils"
import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"

import { foreignKeysOf } from "~/src/lib/testing/lib/database-schema"

const NOW = new Date("2026-11-22T12:00:00Z")
const LATER = new Date("2026-11-29T12:00:00Z")
const ADDRESS = "ada@example.test"
const ACCOUNT_COLUMNS = ["accepted_by", "invited_by", "revoked_by"]

describe("invitation schema", () => {
  it("keeps an invitation when the accounts it names are deleted", () => {
    expect(foreignKeysOf(invitation)).toStrictEqual(
      ACCOUNT_COLUMNS.map((column) => ({ columns: [column], onDelete: "set null", parent: "user", parentColumns: ["id"] })),
    )
  })

  it("allows one open invitation per address", () => {
    const unique = getTableConfig(invitation).indexes.filter(({ config }) => config.unique)

    expect(unique.map(({ config: { columns, name, where } }) => ({ columns, name, where }))).toStrictEqual([
      {
        columns: [invitation.email],
        name: "invitation_open_email_uidx",
        where: sql`${invitation.acceptedAt} is null and ${invitation.revokedAt} is null`,
      },
    ])
  })

  it("names the statuses of a link with these values", () => {
    expect(INVITATION.STATUS).toStrictEqual({ ACCEPTED: "accepted", EXPIRED: "expired", PENDING: "pending", REVOKED: "revoked" })
  })

  it("tells an accepted, revoked, expired and pending link apart", () => {
    const pending = { acceptedAt: null, expiresAt: LATER, revokedAt: null }

    expect(invitationStatus({ ...pending, now: NOW })).toBe(INVITATION.STATUS.PENDING)
    expect(invitationStatus({ ...pending, expiresAt: NOW, now: NOW })).toBe(INVITATION.STATUS.EXPIRED)
    expect(invitationStatus({ ...pending, now: NOW, revokedAt: NOW })).toBe(INVITATION.STATUS.REVOKED)
    expect(invitationStatus({ ...pending, acceptedAt: NOW, now: NOW, revokedAt: NOW })).toBe(INVITATION.STATUS.ACCEPTED)
  })

  it("takes an address with a role and a language, and only a token of the issued length", () => {
    const valid = { email: ADDRESS, locale: I18N.SUPPORTED_LOCALE.DE_DE, role: AUTH.ROLE.ADMIN }

    expect(invitationZodSchemas.createInvitation.safeParse(valid).success).toBe(true)
    expect(invitationZodSchemas.createInvitation.safeParse({ ...valid, email: "ada" }).success).toBe(false)
    expect(invitationZodSchemas.tokenInput.safeParse({ token: "a".repeat(INVITATION.TOKEN_LENGTH) }).success).toBe(true)
    expect(invitationZodSchemas.tokenInput.safeParse({ token: "a" }).success).toBe(false)
  })
})
