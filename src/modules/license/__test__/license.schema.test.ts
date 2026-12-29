import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"
import { license, licenseRelations, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { user } from "~/src/modules/user/user.schema"

import { foreignKeysOf, relationsOf } from "~/src/lib/testing/lib/database-schema"

import { ROUTES } from "~/src/routes"

describe("license schema", () => {
  it("ties a licence to the user who bought it, and keeps it with no account when that account is deleted", () => {
    expect(foreignKeysOf(license)).toStrictEqual([{ columns: ["user_id"], onDelete: "set null", parent: "user", parentColumns: ["id"] }])
    expect(relationsOf({ schema: { license, licenseRelations, user }, table: "license" })).toStrictEqual(["user"])
    expect(license.userId.notNull).toBe(false)
  })

  it("forgets the revoked orders of a deleted account", () => {
    expect(foreignKeysOf(revokedLicenseOrder)).toStrictEqual([
      { columns: ["user_id"], onDelete: "cascade", parent: "user", parentColumns: ["id"] },
    ])
  })

  it("stores its tiers and statuses with these values", () => {
    expect(license.tier.enumValues).toStrictEqual(["core", "complete", "agency"])
    expect(license.status.enumValues).toStrictEqual(["active", "revoked", "refunded"])
  })

  it("accepts a tier the checkout can start, with the page on the site its back button returns to", () => {
    expect(
      licenseZodSchemas.startCheckout.safeParse({
        locale: I18N.SUPPORTED_LOCALE.EN_US,
        returnPath: "/app?tier=complete",
        tier: LICENSE.TIER.COMPLETE,
      }).success,
    ).toBe(true)
    expect(
      licenseZodSchemas.startCheckout.safeParse({ locale: I18N.SUPPORTED_LOCALE.EN_US, returnPath: ROUTES.APP.INDEX, tier: "enterprise" })
        .success,
    ).toBe(false)
    expect(
      licenseZodSchemas.startCheckout.safeParse({ locale: I18N.SUPPORTED_LOCALE.EN_US, tier: LICENSE.TIER.COMPLETE }).error?.issues,
    ).toStrictEqual([expect.objectContaining({ path: ["returnPath"] })])
  })
})
