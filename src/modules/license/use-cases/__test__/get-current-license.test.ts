import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

import { omit } from "~/src/lib/collections/omit"
import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

vi.mock(import("~/src/modules/license/use-cases/get-license"), { spy: true })

const session = createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER })
const ownedLicense = licenseRow({ userId: session.user.id })

describe("the current licence", () => {
  it("loads only the authenticated customer's license, without its key", async () => {
    signInAs(session.user)
    const get = vi.mocked(getLicense).mockReset().mockResolvedValue(ownedLicense)
    const { license } = await executeQuery(currentLicenseQuery)

    expect(license).toStrictEqual(omit({ keys: ["key"], object: ownedLicense }))
    expect(license).toStrictEqual(Object.fromEntries(Object.entries(ownedLicense).filter(([field]) => field !== "key")))
    expect(get).toHaveBeenCalledWith(session.user.id)
  })

  it("gives the key to a customer whose email is confirmed", async () => {
    signInAs(session.user)
    vi.mocked(getLicense).mockReset().mockResolvedValue(ownedLicense)

    await expect(executeQuery(currentLicenseKeyQuery)).resolves.toStrictEqual({ isPending: false, key: ownedLicense.key })
  })

  it("withholds the key, without reading the licence, until the customer confirms their email", async () => {
    signInAs({ emailVerified: false })
    const get = vi.mocked(getLicense).mockReset().mockResolvedValue(ownedLicense)

    await expect(executeQuery(currentLicenseKeyQuery)).resolves.toStrictEqual({ isPending: false })
    expect(get).not.toHaveBeenCalled()
  })

  it("says that the key is pending until Polar issues the one of a new licence", async () => {
    signInAs(session.user)
    vi.mocked(getLicense)
      .mockReset()
      .mockResolvedValue({ ...ownedLicense, key: null })

    await expect(executeQuery(currentLicenseKeyQuery)).resolves.toStrictEqual({ isPending: true })
  })

  it("has no key for a confirmed customer without a licence", async () => {
    signInAs(session.user)
    vi.mocked(getLicense).mockReset().mockResolvedValue(undefined)

    await expect(executeQuery(currentLicenseKeyQuery)).resolves.toStrictEqual({ isPending: false })
  })

  it("returns a defined empty result for an account without a license", async () => {
    signInAs(session.user)
    vi.mocked(getLicense).mockReset().mockResolvedValue(undefined)

    await expect(executeQuery(currentLicenseQuery)).resolves.toStrictEqual({ license: undefined })
  })

  it("rejects a signed-out caller before querying a license", async () => {
    signOut()
    const get = vi.mocked(getLicense).mockReset()

    await expect(executeQuery(currentLicenseQuery)).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
    await expect(executeQuery(currentLicenseKeyQuery)).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
    expect(get).not.toHaveBeenCalled()
  })
})
