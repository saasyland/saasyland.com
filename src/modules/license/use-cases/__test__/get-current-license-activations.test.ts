import { hashKey } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { LICENSE } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"
import { activatePolarLicenseKey, createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf } from "~/src/lib/testing/mocks/polar"

vi.mock(import("~/src/modules/license/use-cases/get-license"), { spy: true })

const session = createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER })
const ownedLicense = licenseRow({ userId: session.user.id })
const issuedKey = { polarLicenseKeyId: "polar-license-1", tier: ownedLicense.tier }

describe(licenseActivationsQuery, () => {
  it("returns no activations for an account without a license", async () => {
    signInAs(session.user)
    vi.mocked(getLicense).mockReset().mockResolvedValue(undefined)

    await expect(executeQuery(licenseActivationsQuery(issuedKey))).resolves.toStrictEqual({
      activations: [],
      limitActivations: 0,
      outcome: READ_OUTCOME.READY,
    })
  })

  it("does not call Polar before a license key is attached", async () => {
    signInAs(session.user)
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
    const order = createPolarOrder({ externalCustomerId: session.user.id, productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE] })
    const grant = grantPolarLicenseKey({ order })
    const activation = activatePolarLicenseKey({ grant, label: "Laptop" })
    signInAs(session.user)
    vi.mocked(getLicense)
      .mockReset()
      .mockResolvedValue({ ...ownedLicense, polarLicenseKeyId: polarLicenseKeyOf(grant).id })
    const granted = { ...issuedKey, polarLicenseKeyId: polarLicenseKeyOf(grant).id }

    await expect(executeQuery(licenseActivationsQuery(granted))).resolves.toStrictEqual({
      activations: [activation],
      limitActivations: LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE],
      outcome: READ_OUTCOME.READY,
    })
  })

  it("keeps the tier's machine limit and marks the machines unavailable when Polar does not answer for the key", async () => {
    signInAs(session.user)
    vi.mocked(getLicense)
      .mockReset()
      .mockResolvedValue({
        ...ownedLicense,
        polarLicenseKeyId: "unknown-to-polar",
        tier: LICENSE.TIER.COMPLETE,
      })
    const consoleError = vi.spyOn(console, "error").mockReturnValue()

    await expect(executeQuery(licenseActivationsQuery(issuedKey))).resolves.toStrictEqual({
      limitActivations: LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.COMPLETE],
      outcome: READ_OUTCOME.UNAVAILABLE,
    })
    expect(consoleError).toHaveBeenCalledWith(
      { event: LOG_EVENT.LICENSE.MACHINES, polarLicenseKeyId: "unknown-to-polar" },
      expect.any(Error),
    )
  })

  it("keys the activations by the licence key and its tier, so a key that arrives or an upgrade reads them afresh", () => {
    const keys = [issuedKey, { ...issuedKey, polarLicenseKeyId: "polar-license-2" }, { ...issuedKey, tier: LICENSE.TIER.COMPLETE }].map(
      (issued) => licenseActivationsQuery(issued).queryKey,
    )

    expect(new Set(keys.map((key) => hashKey(key))).size).toBe(keys.length)
    expect(keys.map((key) => key.slice(0, LICENSE.QUERY_KEYS.ACTIVATIONS.length))).toStrictEqual(
      keys.map(() => LICENSE.QUERY_KEYS.ACTIVATIONS),
    )
  })

  it("rejects a signed-out caller before querying a license", async () => {
    signOut()
    const get = vi.mocked(getLicense).mockReset()

    await expect(executeQuery(licenseActivationsQuery(issuedKey))).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
    expect(get).not.toHaveBeenCalled()
  })
})
