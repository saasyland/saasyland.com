import { API_ERROR } from "@saasyland/stack/api"
import { assert, describe, expect, it, vi } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LAPTOP, LAPTOP_ACTIVATION, STUDIO, activate, buy, summary } from "~/src/modules/license/__test__/fixtures/license-api"
import { LICENSE } from "~/src/modules/license/license.constants"

import { POLAR_API, activatePolarLicenseKey, polarLicenseKeyOf } from "~/src/lib/testing/mocks/polar"
import { fetchFromProviders } from "~/src/lib/testing/mocks/providers"

const LICENSE_KEY_READ = new URLPattern({ pathname: POLAR_API.LICENSE_KEY })
const TWO_REQUESTS = 2

const holdKeyReadsUntil = (readers: number): void => {
  const { promise, resolve } = Promise.withResolvers<void>()
  let reads = 0
  vi.stubGlobal("fetch", async (...input: Parameters<typeof fetch>) => {
    const request = new Request(...input)

    if (request.method === HTTP.METHOD.GET && LICENSE_KEY_READ.test(request.url)) {
      reads += 1

      if (reads === readers) {
        resolve()
      }

      await promise
    }

    return fetchFromProviders(request)
  })
}

describe("activations sent at once", () => {
  it("takes one slot when the same machine sends two activations at once", async () => {
    const buyer = await buy()
    holdKeyReadsUntil(TWO_REQUESTS)

    const answers = await Promise.all([
      activate({ credentials: { key: buyer.key, machine: STUDIO } }),
      activate({ credentials: { key: buyer.key, machine: STUDIO } }),
    ])

    const [activation, ...others] = polarLicenseKeyOf(buyer.grant).activations
    assert(activation)

    expect(others).toStrictEqual([])

    const reused = { activationId: activation.id, license: summary({ machinesUsed: 1, tier: LICENSE.TIER.CORE }) }

    expect(answers.map(({ result }) => result)).toStrictEqual(
      expect.arrayContaining([
        { data: reused, status: HTTP.STATUS.CREATED, success: true },
        { data: reused, status: HTTP.STATUS.OK, success: true },
      ]),
    )
  })

  it("gives the last slot to one of two machines that ask at once and answers the other activationLimitReached", async () => {
    const buyer = await buy()
    const limit = LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE]
    for (const slot of Array.from({ length: limit - 1 }).keys()) {
      activatePolarLicenseKey({ grant: buyer.grant, label: `Portal machine ${slot + 1}` })
    }

    holdKeyReadsUntil(TWO_REQUESTS)

    const answers = await Promise.all([
      activate({ credentials: { key: buyer.key, machine: STUDIO } }),
      activate({ credentials: { key: buyer.key, machine: LAPTOP }, input: LAPTOP_ACTIVATION }),
    ])

    const results = answers.map(({ result }) => result)

    expect(polarLicenseKeyOf(buyer.grant).activations).toHaveLength(limit)
    expect(results.filter((result) => result.success).map(({ status }) => status)).toStrictEqual([HTTP.STATUS.CREATED])
    expect(results.filter((result) => !result.success).map(({ failure }) => failure.code)).toStrictEqual([
      API_ERROR.ACTIVATION_LIMIT_REACHED,
    ])
  })
})
