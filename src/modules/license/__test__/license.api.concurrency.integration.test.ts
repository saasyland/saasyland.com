import { API_ERROR } from "@saasyland/stack/api"
import { afterEach, assert, expect, it, vi } from "vite-plus/test"

import { POLAR_API, activatePolarLicenseKey, polarLicenseKeyOf } from "~/src/platform/testing/mocks/polar"
import { fetchFromProviders } from "~/src/platform/testing/mocks/providers"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LAPTOP, LAPTOP_ACTIVATION, STUDIO, activate, buy, summary } from "~/src/modules/license/__test__/fixtures/license-api"
import { LICENSE_ACTIVATION_LIMITS, LICENSE_TIER } from "~/src/modules/license/license.constants"

import { codeUnitOrder } from "~/src/lib/sort-order"

const LICENSE_KEY_READ = new URLPattern({ pathname: POLAR_API.LICENSE_KEY })
const TWO_REQUESTS = 2

const holdKeyReadsUntil = (readers: number): void => {
  const { promise, resolve } = Promise.withResolvers<void>()
  let reads = 0
  vi.stubGlobal("fetch", async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const request = new Request(input, init)

    if (request.method === "GET" && LICENSE_KEY_READ.test(request.url)) {
      reads += 1

      if (reads === readers) {
        resolve()
      }

      await promise
    }

    return fetchFromProviders(request)
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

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
  const reused = { activationId: activation.id, license: summary({ machinesUsed: 1, tier: LICENSE_TIER.CORE }) }
  expect(answers.map(({ result }) => result)).toStrictEqual(
    expect.arrayContaining([
      { data: reused, status: HTTP_STATUS.CREATED, success: true },
      { data: reused, status: HTTP_STATUS.OK, success: true },
    ]),
  )
})

it("gives the last slot to one of two machines that ask at once and answers the other activationLimitReached", async () => {
  const buyer = await buy()
  const limit = LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE]
  for (let slot = 1; slot < limit; slot++) {
    activatePolarLicenseKey({ grant: buyer.grant, label: `Portal machine ${String(slot)}` })
  }

  holdKeyReadsUntil(TWO_REQUESTS)

  const answers = await Promise.all([
    activate({ credentials: { key: buyer.key, machine: STUDIO } }),
    activate({ credentials: { key: buyer.key, machine: LAPTOP }, input: LAPTOP_ACTIVATION }),
  ])

  const outcomes = answers.map(({ result }) => (result.success ? String(result.status) : result.failure.code))
  expect(polarLicenseKeyOf(buyer.grant).activations).toHaveLength(limit)
  expect(outcomes.toSorted(codeUnitOrder)).toStrictEqual(
    [String(HTTP_STATUS.CREATED), API_ERROR.ACTIVATION_LIMIT_REACHED].toSorted(codeUnitOrder),
  )
})
