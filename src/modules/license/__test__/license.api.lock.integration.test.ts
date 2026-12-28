import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { STUDIO, activate, buy, expectServiceUnavailable, summary } from "~/src/modules/license/__test__/fixtures/license-api"
import { LICENSE } from "~/src/modules/license/license.constants"
import { countRequest, lockCounter } from "~/src/modules/rate-limit/rate-limit.server"

import { polarLicenseKeyOf } from "~/src/lib/testing/mocks/polar"
import { wait } from "~/src/lib/time/duration"

vi.mock(import("~/src/lib/time/duration"), async (importOriginal) => ({
  ...(await importOriginal()),
  wait: vi.fn<() => Promise<void>>(() => Promise.resolve()),
}))

const FIRST_ATTEMPT = 1

const holdActivationLock = (polarLicenseKeyId: string) =>
  countRequest(lockCounter({ id: polarLicenseKeyId, lock: LICENSE.ACTIVATION_LOCK }))

afterEach(() => {
  vi.mocked(wait).mockClear()
})

describe("the lock of a licence key", () => {
  it("answers serviceUnavailable without activating while another activation of the key holds the lock for the whole wait", async () => {
    const buyer = await buy()
    await holdActivationLock(polarLicenseKeyOf(buyer.grant).id)

    expectServiceUnavailable(await activate({ credentials: { key: buyer.key, machine: STUDIO } }))

    expect(wait).toHaveBeenCalledTimes(LICENSE.ACTIVATION_LOCK.ATTEMPTS - FIRST_ATTEMPT)
    expect(wait).toHaveBeenCalledWith(LICENSE.ACTIVATION_LOCK.POLL_MS)
    expect(polarLicenseKeyOf(buyer.grant).activations).toStrictEqual([])
  })

  it("frees the lock after each activation, so the next one goes ahead at once", async () => {
    const buyer = await buy()

    await activate({ credentials: { key: buyer.key, machine: STUDIO } })
    const { result } = await activate({ credentials: { key: buyer.key, machine: STUDIO } })

    expect(result).toMatchObject({
      data: { license: summary({ machinesUsed: 1, tier: LICENSE.TIER.CORE }) },
      status: HTTP.STATUS.OK,
      success: true,
    })
    expect(wait).not.toHaveBeenCalled()
  })
})
