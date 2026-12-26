import { afterEach, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LICENSE_STATUS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

import { omit } from "~/src/lib/collections/omit"
import { executeQuery } from "~/src/lib/testing/lib/query"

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

afterEach(() => vi.restoreAllMocks())

it("loads only the authenticated customer's license, without its key", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
  const get = vi.mocked(getLicense).mockReset().mockResolvedValue(ownedLicense)
  const { license } = await executeQuery(currentLicenseQuery)

  expect(license).toStrictEqual(omit({ keys: ["key"], object: ownedLicense }))
  expect(license).toStrictEqual(Object.fromEntries(Object.entries(ownedLicense).filter(([field]) => field !== "key")))
  expect(get).toHaveBeenCalledWith(session.user.id)
})

it("gives the key to a customer whose email is confirmed", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
  vi.mocked(getLicense).mockReset().mockResolvedValue(ownedLicense)

  await expect(executeQuery(currentLicenseKeyQuery)).resolves.toStrictEqual({ isPending: false, key: ownedLicense.key })
})

it("withholds the key, without reading the licence, until the customer confirms their email", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue({ ...session, user: { ...session.user, emailVerified: false } })
  const get = vi.mocked(getLicense).mockReset().mockResolvedValue(ownedLicense)

  await expect(executeQuery(currentLicenseKeyQuery)).resolves.toStrictEqual({ isPending: false })
  expect(get).not.toHaveBeenCalled()
})

it("says that the key is pending until Polar issues the one of a new licence", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
  vi.mocked(getLicense)
    .mockReset()
    .mockResolvedValue({ ...ownedLicense, key: null })

  await expect(executeQuery(currentLicenseKeyQuery)).resolves.toStrictEqual({ isPending: true })
})

it("has no key for a confirmed customer without a licence", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
  vi.mocked(getLicense).mockReset().mockResolvedValue(undefined)

  await expect(executeQuery(currentLicenseKeyQuery)).resolves.toStrictEqual({ isPending: false })
})

it("returns a defined empty result for an account without a license", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
  vi.mocked(getLicense).mockReset().mockResolvedValue(undefined)

  await expect(executeQuery(currentLicenseQuery)).resolves.toStrictEqual({ license: undefined })
})

it("rejects a signed-out caller before querying a license", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(null)
  const get = vi.mocked(getLicense).mockReset()

  await expect(executeQuery(currentLicenseQuery)).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  await expect(executeQuery(currentLicenseKeyQuery)).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  expect(get).not.toHaveBeenCalled()
})
