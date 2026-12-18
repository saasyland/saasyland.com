import { env } from "cloudflare:workers"

import { beforeEach, expect, it, vi } from "vite-plus/test"

import { createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf } from "~/src/platform/testing/mocks/polar"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LICENSE_ACTIVATION_LIMITS, LICENSE_STATUS, LICENSE_TIER, type LicenseStatus } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { matchActivationLimit } from "~/src/modules/license/use-cases/match-activation-limit"
import { user } from "~/src/modules/user/user.schema"

const USER_ID = "limit-owner"

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

const coreKey = () => {
  const order = createPolarOrder({ externalCustomerId: USER_ID, productId: env.POLAR_PRODUCT_ID_CORE })

  return { grant: grantPolarLicenseKey({ order }), order }
}

const holdCompleteLicense = async ({
  polarLicenseKeyId,
  status,
}: {
  readonly polarLicenseKeyId: string | null
  readonly status: LicenseStatus
}): Promise<void> => {
  await db.insert(license).values({
    id: crypto.randomUUID(),
    polarCustomerId: "cus_limit",
    polarLicenseKeyId,
    status,
    tier: LICENSE_TIER.COMPLETE,
    userId: USER_ID,
  })
}

beforeEach(async () => {
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: "limit@example.test", id: USER_ID, name: "Buyer" })
})

it("sets the machine limit of an active licence's key to its tier's limit", async () => {
  const { grant } = coreKey()
  await holdCompleteLicense({ polarLicenseKeyId: polarLicenseKeyOf(grant).id, status: LICENSE_STATUS.ACTIVE })

  await matchActivationLimit(USER_ID)

  expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.COMPLETE])
})

it.each([LICENSE_STATUS.REFUNDED, LICENSE_STATUS.REVOKED] as const)("leaves the key of a %s licence alone", async (status) => {
  const { grant } = coreKey()
  await holdCompleteLicense({ polarLicenseKeyId: polarLicenseKeyOf(grant).id, status })

  await matchActivationLimit(USER_ID)

  expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE])
})

it("asks Polar nothing for an account without a licence, or for a licence whose key Polar has not issued yet", async () => {
  const fetch = vi.spyOn(globalThis, "fetch")

  await matchActivationLimit(USER_ID)
  await holdCompleteLicense({ polarLicenseKeyId: null, status: LICENSE_STATUS.ACTIVE })
  await matchActivationLimit(USER_ID)

  expect(fetch).not.toHaveBeenCalled()
})
