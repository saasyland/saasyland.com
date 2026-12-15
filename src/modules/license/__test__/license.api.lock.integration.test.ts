import { afterEach, expect, it, vi } from "vite-plus/test"

import { polarLicenseKeyOf } from "~/src/platform/testing/mocks/polar"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { STUDIO, activate, buy, expectServiceUnavailable, summary } from "~/src/modules/license/__test__/fixtures/license-api"
import { LICENSE_ACTIVATION_LOCK, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { countRequest } from "~/src/modules/rate-limit/rate-limit.limiter"

import { wait } from "~/src/lib/duration"

vi.mock(import("~/src/lib/duration"), async (importOriginal) => ({ ...(await importOriginal()), wait: vi.fn(() => Promise.resolve()) }))

const holdActivationLock = (licenseKeyId: string) =>
  countRequest({ key: `${LICENSE_ACTIVATION_LOCK.KIND}:${licenseKeyId}`, limit: 1, windowSeconds: LICENSE_ACTIVATION_LOCK.SECONDS })

afterEach(() => {
  vi.mocked(wait).mockClear()
})

it("answers serviceUnavailable without activating while another activation of the key holds the lock for the whole wait", async () => {
  const buyer = await buy()
  await holdActivationLock(polarLicenseKeyOf(buyer.grant).id)

  expectServiceUnavailable(await activate({ key: buyer.key, machine: STUDIO }))

  expect(wait).toHaveBeenCalledTimes(LICENSE_ACTIVATION_LOCK.ATTEMPTS - 1)
  expect(wait).toHaveBeenCalledWith(LICENSE_ACTIVATION_LOCK.POLL_MS)
  expect(polarLicenseKeyOf(buyer.grant).activations).toStrictEqual([])
})

it("frees the lock after each activation, so the next one goes ahead at once", async () => {
  const buyer = await buy()

  await activate({ key: buyer.key, machine: STUDIO })
  const { result } = await activate({ key: buyer.key, machine: STUDIO })

  expect(result).toMatchObject({ data: { license: summary(LICENSE_TIER.CORE, 1) }, status: HTTP_STATUS.OK, success: true })
  expect(wait).not.toHaveBeenCalled()
})
