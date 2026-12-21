import { API_ERROR } from "@saasyland/stack/api"
import { eq } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { polarLicenseKeyOf } from "~/src/platform/testing/mocks/polar"
import { POLAR_LICENSE_KEYS_API } from "~/src/platform/testing/mocks/polar-license-keys"
import { fetchFromProviders } from "~/src/platform/testing/mocks/providers"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import {
  ENDPOINT_CALLS,
  STUDIO,
  UNKNOWN_KEY,
  activate,
  buy,
  consoleErrors,
  expectFailureLogged,
  expectKeyNotLogged,
  expectServiceUnavailable,
  getLicense,
  licenseRecords,
} from "~/src/modules/license/__test__/fixtures/license-api"
import { license } from "~/src/modules/license/license.schema"

const rotatedOutsideTheSite = async (buyer: Awaited<ReturnType<typeof buy>>) => {
  const { id } = polarLicenseKeyOf(buyer.grant)
  const { key } = await polar.licenseKeys.rotate(id)

  return { id, key }
}

const POLAR_FAILURE = "upstream failed"

const failingKeyValidation = (): void => {
  vi.stubGlobal("fetch", (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const request = new Request(input, init)

    if (new URL(request.url).pathname === POLAR_LICENSE_KEYS_API.LICENSE_KEY_VALIDATION) {
      return Promise.resolve(new Response(POLAR_FAILURE, { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }))
    }

    return fetchFromProviders(request)
  })
}

const keysOfLicence = async (polarLicenseKeyId: string) => {
  const rows = await db.select({ key: license.key }).from(license).where(eq(license.polarLicenseKeyId, polarLicenseKeyId))

  return rows.map(({ key }) => key)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("a licence key rotated in Polar outside the site", () => {
  it.each(ENDPOINT_CALLS)("is found by its Polar key id when $name presents the new key", async ({ call }) => {
    const rotated = await rotatedOutsideTheSite(await buy())

    const { result } = await call({ key: rotated.key, machine: STUDIO })

    expect(result).not.toMatchObject({ failure: { code: API_ERROR.INVALID_LICENSE_KEY } })
    await expect(keysOfLicence(rotated.id)).resolves.toStrictEqual([rotated.key])
  })

  it("activates a machine with the new key and records the first activation on the licence", async () => {
    const rotated = await rotatedOutsideTheSite(await buy())

    const { result } = await activate({ credentials: { key: rotated.key, machine: STUDIO } })

    const records = await licenseRecords(rotated.key)

    expect(result).toMatchObject({ status: HTTP_STATUS.CREATED, success: true })
    expect(records.activatedAt).toBeInstanceOf(Date)
  })

  it.each(ENDPOINT_CALLS)(
    "answers $name with invalidLicenseKey to the key it replaced, and moves the licence to the new key",
    async ({ call }) => {
      const buyer = await buy()
      const rotated = await rotatedOutsideTheSite(buyer)

      const { result } = await call({ key: buyer.key, machine: STUDIO })

      expect(result).toStrictEqual({ failure: { code: API_ERROR.INVALID_LICENSE_KEY }, success: false })
      await expect(keysOfLicence(rotated.id)).resolves.toStrictEqual([rotated.key])
    },
  )
})

describe("a key the licence rows do not hold", () => {
  it("answers invalidLicenseKey when Polar does not know it either", async () => {
    const { result } = await getLicense({ key: UNKNOWN_KEY, machine: STUDIO })

    expect(result).toStrictEqual({ failure: { code: API_ERROR.INVALID_LICENSE_KEY }, success: false })
  })

  it.each(ENDPOINT_CALLS)(
    "answers $name with serviceUnavailable when Polar fails to check it, and logs the failure without the key",
    async ({ call, endpoint }) => {
      const errors = consoleErrors()
      failingKeyValidation()

      expectServiceUnavailable(await call({ key: UNKNOWN_KEY, machine: STUDIO }))
      expectFailureLogged({ errors, pick: endpoint, reason: POLAR_FAILURE })
      expectKeyNotLogged({ errors, key: UNKNOWN_KEY })
    },
  )

  it("answers invalidLicenseKey when Polar knows it but no licence names its Polar key", async () => {
    const buyer = await buy()
    await db.delete(license).where(eq(license.key, buyer.key))

    const { result } = await getLicense({ key: buyer.key, machine: STUDIO })

    expect(result).toStrictEqual({ failure: { code: API_ERROR.INVALID_LICENSE_KEY }, success: false })
  })
})
