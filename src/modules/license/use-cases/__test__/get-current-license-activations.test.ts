import { afterEach, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"
import { activatePolarLicenseKey, createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf } from "~/src/platform/testing/mocks/polar"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { LICENSE_ACTIVATION_LIMITS, LICENSE_QUERY_KEYS, LICENSE_STATUS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

vi.mock(import("~/src/modules/license/use-cases/get-license"), { spy: true })

const session = createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER })
const ownedLicense = {
  activatedAt: null,
  createdAt: new Date(),
  deliveredAt: null,
  id: "owned",
  key: "key",
  lessonOpenedAt: null,
  openedLessonId: null,
  polarCustomerId: "customer",
  polarLicenseKeyId: "polar-license",
  polarOrderId: null,
  purchaseCreatedAt: new Date(0),
  status: LICENSE_STATUS.ACTIVE,
  tier: LICENSE_TIER.CORE,
  updatedAt: new Date(),
  userId: session.user.id,
  withdrawalConsentAt: null,
} satisfies NonNullable<Awaited<ReturnType<typeof getLicense>>>
const issuedKey = { polarLicenseKeyId: ownedLicense.polarLicenseKeyId, tier: ownedLicense.tier }

afterEach(() => vi.restoreAllMocks())

it("returns no activations for an account without a license", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
  vi.mocked(getLicense).mockReset().mockResolvedValue(undefined)

  await expect(executeQuery(licenseActivationsQuery(issuedKey))).resolves.toStrictEqual({
    activations: [],
    limitActivations: 0,
    outcome: READ_OUTCOME.READY,
  })
})

it("does not call Polar before a license key is attached", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
  vi.mocked(getLicense)
    .mockReset()
    .mockResolvedValue({ ...ownedLicense, polarLicenseKeyId: "" })
  const polarRequests = vi.spyOn(globalThis, "fetch")

  await expect(executeQuery(licenseActivationsQuery(issuedKey))).resolves.toStrictEqual({
    activations: [],
    limitActivations: 0,
    outcome: READ_OUTCOME.READY,
  })
  expect(polarRequests).not.toHaveBeenCalled()
})

it("fetches the activations and limit of the owned Polar license key", async () => {
  const order = createPolarOrder({ externalCustomerId: session.user.id, productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE] })
  const grant = grantPolarLicenseKey({ order })
  const activation = activatePolarLicenseKey({ grant, label: "Laptop" })
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
  vi.mocked(getLicense)
    .mockReset()
    .mockResolvedValue({ ...ownedLicense, polarLicenseKeyId: polarLicenseKeyOf(grant).id })
  const granted = { ...issuedKey, polarLicenseKeyId: polarLicenseKeyOf(grant).id }

  await expect(executeQuery(licenseActivationsQuery(granted))).resolves.toStrictEqual({
    activations: [activation],
    limitActivations: LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE],
    outcome: READ_OUTCOME.READY,
  })
})

it("keeps the tier's machine limit and marks the machines unavailable when Polar does not answer for the key", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
  vi.mocked(getLicense)
    .mockReset()
    .mockResolvedValue({
      ...ownedLicense,
      polarLicenseKeyId: "unknown-to-polar",
      tier: LICENSE_TIER.COMPLETE,
    })
  const consoleError = vi.spyOn(console, "error").mockReturnValue()

  await expect(executeQuery(licenseActivationsQuery(issuedKey))).resolves.toStrictEqual({
    activations: [],
    limitActivations: LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.COMPLETE],
    outcome: READ_OUTCOME.UNAVAILABLE,
  })
  expect(consoleError).toHaveBeenCalledWith({ event: LOG_EVENT.LICENSE.MACHINES, polarLicenseKeyId: "unknown-to-polar" }, expect.any(Error))
})

it("keys the activations by the licence key and its tier, so a key that arrives or an upgrade reads them afresh", () => {
  const keys = [issuedKey, { ...issuedKey, polarLicenseKeyId: "polar-license-2" }, { ...issuedKey, tier: LICENSE_TIER.COMPLETE }].map(
    (issued) => licenseActivationsQuery(issued).queryKey,
  )

  expect(new Set(keys.map((key) => JSON.stringify(key))).size).toBe(keys.length)
  expect(keys.map((key) => key.slice(0, LICENSE_QUERY_KEYS.ACTIVATIONS.length))).toStrictEqual(
    keys.map(() => LICENSE_QUERY_KEYS.ACTIVATIONS),
  )
})

it("rejects a signed-out caller before querying a license", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(null)
  const get = vi.mocked(getLicense).mockReset()

  await expect(executeQuery(licenseActivationsQuery(issuedKey))).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  expect(get).not.toHaveBeenCalled()
})
