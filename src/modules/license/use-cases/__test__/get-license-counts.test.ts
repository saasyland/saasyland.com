import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { licenseCountsQuery } from "~/src/modules/license/use-cases/get-license-counts"
import { user } from "~/src/modules/user/user.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const ADMIN_ID = "01900000-0000-7000-8000-000000000031"

const LICENSES = [
  { status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.CORE },
  { status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.CORE },
  { status: LICENSE.STATUS.REFUNDED, tier: LICENSE.TIER.CORE },
  { status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.AGENCY },
  { status: LICENSE.STATUS.REVOKED, tier: LICENSE.TIER.AGENCY },
  { status: LICENSE.STATUS.REVOKED, tier: LICENSE.TIER.AGENCY },
] as const

const noLicenses = (tier: License["select"]["tier"]) => ({
  [LICENSE.STATUS.ACTIVE]: 0,
  [LICENSE.STATUS.REFUNDED]: 0,
  [LICENSE.STATUS.REVOKED]: 0,
  id: tier,
  tier,
})

beforeEach(async () => {
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values([
    { email: "admin@example.test", id: ADMIN_ID, name: "Admin", role: AUTH.ROLE.ADMIN },
    ...LICENSES.map((_, index) => ({
      email: `buyer-${index}@example.test`,
      id: `buyer-${index}`,
      name: `Buyer ${index}`,
      role: AUTH.ROLE.CUSTOMER,
    })),
  ])
  signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })
})

describe("getLicenseCounts", () => {
  it("counts the licences of every tier by status, in the tiers' order, with zero where a tier has none", async () => {
    await db.insert(license).values(
      LICENSES.map(({ status, tier }, index) => ({
        id: `license-${index}`,
        polarCustomerId: `cus_${index}`,
        status,
        tier,
        userId: `buyer-${index}`,
      })),
    )

    await expect(executeQuery(licenseCountsQuery)).resolves.toStrictEqual({
      rows: [
        { ...noLicenses(LICENSE.TIER.CORE), [LICENSE.STATUS.ACTIVE]: 2, [LICENSE.STATUS.REFUNDED]: 1 },
        noLicenses(LICENSE.TIER.COMPLETE),
        { ...noLicenses(LICENSE.TIER.AGENCY), [LICENSE.STATUS.ACTIVE]: 1, [LICENSE.STATUS.REVOKED]: 2 },
      ],
    })
  })

  it("answers zero for every tier when no licence exists", async () => {
    await expect(executeQuery(licenseCountsQuery)).resolves.toStrictEqual({
      rows: [noLicenses(LICENSE.TIER.CORE), noLicenses(LICENSE.TIER.COMPLETE), noLicenses(LICENSE.TIER.AGENCY)],
    })
  })

  it("rejects a caller without admin access", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: "buyer-0", role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(licenseCountsQuery)).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })

  it("rejects an editor, who may open the admin but not read the sales", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: "editor-0", role: AUTH.ROLE.EDITOR }))

    await expect(executeQuery(licenseCountsQuery)).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(licenseCountsQuery)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED.code })
  })
})
