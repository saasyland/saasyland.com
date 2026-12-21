import { afterEach, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { LICENSE_STATUS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { upgradePrice } from "~/src/modules/license/license.upgrade-price"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { upgradePriceQuery } from "~/src/modules/license/use-cases/get-upgrade-price"

vi.mock(import("~/src/modules/license/license.upgrade-price"), { spy: true })

vi.mock(import("~/src/modules/license/use-cases/get-license"), { spy: true })

const session = createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER })
const coreLicense = {
  activatedAt: null,
  createdAt: new Date(),
  deliveredAt: null,
  id: "core",
  key: "key",
  lessonOpenedAt: null,
  openedLessonId: null,
  polarCustomerId: "customer",
  polarLicenseKeyId: "polar-license",
  polarOrderId: "polar-order",
  purchaseCreatedAt: new Date(0),
  status: LICENSE_STATUS.ACTIVE,
  tier: LICENSE_TIER.CORE,
  updatedAt: new Date(),
  userId: session.user.id,
  withdrawalConsentAt: null,
} satisfies NonNullable<Awaited<ReturnType<typeof getLicense>>>

afterEach(() => vi.restoreAllMocks())

it("says the price could not be worked out, instead of failing the licence page, when reading what the buyer paid fails", async () => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
  vi.mocked(getLicense).mockReset().mockResolvedValue(coreLicense)
  const failure = new Error("Polar did not answer")
  vi.mocked(upgradePrice).mockReset().mockRejectedValue(failure)
  const consoleError = vi.spyOn(console, "error").mockReturnValue()

  await expect(executeQuery(upgradePriceQuery({ tier: LICENSE_TIER.COMPLETE }))).resolves.toStrictEqual({
    unavailable: true,
    upgrade: undefined,
  })
  expect(consoleError).toHaveBeenCalledWith("[license] the price of an upgrade to complete could not be worked out", failure)
})
