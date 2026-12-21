import { describe, expect, it } from "vite-plus/test"

import { foreignKeysOf, relationsOf } from "~/src/platform/testing/lib/database-schema"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { license, licenseRelations, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { user } from "~/src/modules/user/user.schema"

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
      licenseZodSchemas.startCheckout.safeParse({ locale: "en-US", returnPath: "/app?tier=complete", tier: LICENSE_TIER.COMPLETE }).success,
    ).toBe(true)
    expect(licenseZodSchemas.startCheckout.safeParse({ locale: "en-US", returnPath: "/app", tier: "enterprise" }).success).toBe(false)
    expect(licenseZodSchemas.startCheckout.safeParse({ locale: "en-US", tier: LICENSE_TIER.COMPLETE }).error?.issues).toStrictEqual([
      expect.objectContaining({ path: ["returnPath"] }),
    ])
  })
})
