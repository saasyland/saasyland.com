import { afterEach, expect, it, vi } from "vite-plus/test"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { STUDIO, activate, buy, expectServiceUnavailable, summary } from "~/src/modules/license/__test__/fixtures/license-api"
import { LICENSE_ACTIVATION_LOCK, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { countRequest } from "~/src/modules/rate-limit/rate-limit.limiter"
import { lockCounter } from "~/src/modules/rate-limit/rate-limit.lock"

import { polarLicenseKeyOf } from "~/src/lib/testing/mocks/polar"
import { wait } from "~/src/lib/time/duration"

vi.mock(import("~/src/lib/time/duration"), async (importOriginal) => ({
  ...(await importOriginal()),
  wait: vi.fn<() => Promise<void>>(() => Promise.resolve()),
}))

const FIRST_ATTEMPT = 1

const holdActivationLock = (polarLicenseKeyId: string) =>
  countRequest(lockCounter({ id: polarLicenseKeyId, lock: LICENSE_ACTIVATION_LOCK }))

afterEach(() => {
  vi.mocked(wait).mockClear()
})

it("answers serviceUnavailable without activating while another activation of the key holds the lock for the whole wait", async () => {
  const buyer = await buy()
  await holdActivationLock(polarLicenseKeyOf(buyer.grant).id)

  expectServiceUnavailable(await activate({ credentials: { key: buyer.key, machine: STUDIO } }))

  expect(wait).toHaveBeenCalledTimes(LICENSE_ACTIVATION_LOCK.ATTEMPTS - FIRST_ATTEMPT)
  expect(wait).toHaveBeenCalledWith(LICENSE_ACTIVATION_LOCK.POLL_MS)
  expect(polarLicenseKeyOf(buyer.grant).activations).toStrictEqual([])
})

it("frees the lock after each activation, so the next one goes ahead at once", async () => {
  const buyer = await buy()

  await activate({ credentials: { key: buyer.key, machine: STUDIO } })
  const { result } = await activate({ credentials: { key: buyer.key, machine: STUDIO } })

  expect(result).toMatchObject({
    data: { license: summary({ machinesUsed: 1, tier: LICENSE_TIER.CORE }) },
    status: HTTP_STATUS.OK,
    success: true,
  })
  expect(wait).not.toHaveBeenCalled()
})
