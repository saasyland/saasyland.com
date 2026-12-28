import { env } from "cloudflare:workers"

import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { matchActivationLimit } from "~/src/modules/license/use-cases/match-activation-limit"
import { user } from "~/src/modules/user/user.schema"

import { createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf } from "~/src/lib/testing/mocks/polar"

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
  readonly status: License["select"]["status"]
}): Promise<void> => {
  await db.insert(license).values({
    id: crypto.randomUUID(),
    polarCustomerId: "cus_limit",
    polarLicenseKeyId,
    status,
    tier: LICENSE.TIER.COMPLETE,
    userId: USER_ID,
  })
}

beforeEach(async () => {
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values({ email: "limit@example.test", id: USER_ID, name: "Buyer" })
})

describe(matchActivationLimit, () => {
  it("sets the machine limit of an active licence's key to its tier's limit", async () => {
    const { grant } = coreKey()
    await holdCompleteLicense({ polarLicenseKeyId: polarLicenseKeyOf(grant).id, status: LICENSE.STATUS.ACTIVE })

    await matchActivationLimit(USER_ID)

    expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.COMPLETE])
  })

  it.each([LICENSE.STATUS.REFUNDED, LICENSE.STATUS.REVOKED] as const)("leaves the key of a %s licence alone", async (status) => {
    const { grant } = coreKey()
    await holdCompleteLicense({ polarLicenseKeyId: polarLicenseKeyOf(grant).id, status })

    await matchActivationLimit(USER_ID)

    expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE])
  })

  it("asks Polar nothing for an account without a licence, or for a licence whose key Polar has not issued yet", async () => {
    const fetch = vi.spyOn(globalThis, "fetch")

    await matchActivationLimit(USER_ID)
    await holdCompleteLicense({ polarLicenseKeyId: null, status: LICENSE.STATUS.ACTIVE })
    await matchActivationLimit(USER_ID)

    expect(fetch).not.toHaveBeenCalled()
  })
})
