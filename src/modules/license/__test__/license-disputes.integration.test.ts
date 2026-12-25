import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"
import {
  createPolarDispute,
  grantPolarLicenseKey,
  polarLicenseKeyOf,
  revokePolarLicenseKey,
  revokePolarScope,
} from "~/src/platform/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { POLAR_DISPUTE_STATUS, POLAR_LICENSE_KEY_STATUS, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { type Buyer, actAs } from "~/src/modules/license/__test__/fixtures/checkout"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { buyLicense, currentLicense, deliver, emailSubjects, paidOrder, upgradeTo } from "~/src/modules/license/__test__/fixtures/webhooks"
import {
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_EMAIL_PURPOSE,
  LICENSE_STATUS,
  LICENSE_TIER,
  LICENSE_WEBHOOK_EVENTS,
} from "~/src/modules/license/license.constants"
import { upgradePriceQuery } from "~/src/modules/license/use-cases/get-upgrade-price"

const OLDER = { created_at: "2026-11-01T10:00:00.000Z" }
const NEWER = { created_at: "2026-11-20T10:00:00.000Z" }
const LACKS_DISPUTES_SCOPE = `the token lacks the ${POLAR_SCOPE.DISPUTES} scope`

const upgradedToComplete = async () => {
  const { buyer, grant, order } = await buyLicense({ tier: LICENSE_TIER.CORE })
  const before = await currentLicense(buyer)
  const upgrade = await upgradeTo({ buyer, tier: LICENSE_TIER.COMPLETE })
  await deliver({ data: upgrade.order, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })
  const upgradeGrant = grantPolarLicenseKey({ order: upgrade.order })
  await deliver({ data: upgradeGrant, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated })

  return { before, buyer, grant, order, upgrade: upgrade.order, upgradeGrant }
}

const upgradeCredit = async (buyer: Buyer): Promise<number | undefined> => {
  actAs({ buyer })
  const { upgrade } = await executeQuery(upgradePriceQuery({ tier: LICENSE_TIER.COMPLETE }))

  return upgrade?.credit
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("payment disputes", () => {
  it("ends the licence once, however often and in whatever order Polar delivers the events of a won and a later lost dispute", async () => {
    const { buyer, grant, order } = await buyLicense()
    const won = createPolarDispute({ fields: OLDER, orderId: order.id, status: POLAR_DISPUTE_STATUS.WON })
    const lost = createPolarDispute({ fields: NEWER, orderId: order.id, status: POLAR_DISPUTE_STATUS.LOST })
    const revoked = revokePolarLicenseKey(grant)

    for (const [type, data] of [
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, lost],
      [LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, won],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, lost],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, won],
      [LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
    ] as const) {
      await expect(deliver({ data, type })).resolves.toBe(HTTP_STATUS.OK)
    }

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE_STATUS.REVOKED })
    expect(polarLicenseKeyOf(grant).status).toBe(POLAR_LICENSE_KEY_STATUS.REVOKED)
    expect(emailSubjects({ email: buyer.account.email, purpose: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE })).toStrictEqual([
      "Your SaaSy Land Core licence is no longer active",
    ])
  })

  it("keeps the licence without an email, however often and in whatever order Polar delivers the events of a lost and a later won dispute", async () => {
    const { buyer, grant, order } = await buyLicense()
    const lost = createPolarDispute({ fields: OLDER, orderId: order.id, status: POLAR_DISPUTE_STATUS.LOST })
    const won = createPolarDispute({ fields: NEWER, orderId: order.id, status: POLAR_DISPUTE_STATUS.WON })
    const revoked = revokePolarLicenseKey(grant)

    for (const [type, data] of [
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, won],
      [LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, lost],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, won],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, lost],
      [LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
    ] as const) {
      await expect(deliver({ data, type })).resolves.toBe(HTTP_STATUS.OK)
    }

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE_STATUS.ACTIVE })
    expect(polarLicenseKeyOf(grant).status).toBe(POLAR_LICENSE_KEY_STATUS.GRANTED)
    expect(emailSubjects({ email: buyer.account.email, purpose: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE })).toStrictEqual([])
  })
})

describe("payment disputes on an earlier purchase", () => {
  it("credits no upgrade with an order whose dispute the seller lost, and credits it again once a later dispute is won", async () => {
    const { buyer, order: first } = await buyLicense({ tier: LICENSE_TIER.CORE })
    const lost = createPolarDispute({ fields: OLDER, orderId: first.id, status: POLAR_DISPUTE_STATUS.LOST })
    await deliver({ data: lost, type: LICENSE_WEBHOOK_EVENTS.onDisputeUpdated })
    const second = await paidOrder({ buyer, tier: LICENSE_TIER.CORE })
    await deliver({ data: second, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })
    await deliver({ data: grantPolarLicenseKey({ order: second }), type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ polarOrderId: second.id, status: LICENSE_STATUS.ACTIVE })
    await expect(upgradeCredit(buyer)).resolves.toBe(LICENSE_TEST_PRICES[LICENSE_TIER.CORE])

    const won = createPolarDispute({ fields: NEWER, orderId: first.id, status: POLAR_DISPUTE_STATUS.WON })

    await expect(deliver({ data: won, type: LICENSE_WEBHOOK_EVENTS.onDisputeUpdated })).resolves.toBe(HTTP_STATUS.OK)

    await expect(currentLicense(buyer)).resolves.toMatchObject({ polarOrderId: second.id, tier: LICENSE_TIER.CORE })
    await expect(upgradeCredit(buyer)).resolves.toBe(2 * LICENSE_TEST_PRICES[LICENSE_TIER.CORE])
  })
})

describe("payment disputes on upgrades", () => {
  it("puts the licence back on its earlier tier and machine limit when a dispute on the upgrade is lost, tells the buyer once and never upgrades it again", async () => {
    const { before, buyer, grant, order, upgrade, upgradeGrant } = await upgradedToComplete()
    const dispute = createPolarDispute({ orderId: upgrade.id, status: POLAR_DISPUTE_STATUS.LOST })
    const revoked = revokePolarLicenseKey(upgradeGrant)

    await expect(deliver({ data: dispute, type: LICENSE_WEBHOOK_EVENTS.onDisputeUpdated })).resolves.toBe(HTTP_STATUS.OK)
    await expect(deliver({ data: revoked, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked })).resolves.toBe(HTTP_STATUS.OK)
    await expect(deliver({ data: dispute, type: LICENSE_WEBHOOK_EVENTS.onDisputeUpdated })).resolves.toBe(HTTP_STATUS.OK)
    await expect(deliver({ data: upgrade, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })).resolves.toBe(HTTP_STATUS.OK)

    await expect(currentLicense(buyer)).resolves.toMatchObject({
      key: before?.key,
      polarOrderId: order.id,
      status: LICENSE_STATUS.ACTIVE,
      tier: LICENSE_TIER.CORE,
    })
    expect(polarLicenseKeyOf(grant)).toMatchObject({
      limit_activations: LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE],
      status: POLAR_LICENSE_KEY_STATUS.GRANTED,
    })
    expect(emailSubjects({ email: buyer.account.email, purpose: LICENSE_EMAIL_PURPOSE.UPGRADE_REVOCATION_NOTICE })).toStrictEqual([
      "Your SaaSy Land upgrade to Complete is no longer active",
    ])
    expect(emailSubjects({ email: buyer.account.email, purpose: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE })).toStrictEqual([])
  })

  it("applies the upgrade again when the seller wins the dispute on it after Polar revoked the upgrade's key", async () => {
    const { buyer, grant, upgrade, upgradeGrant } = await upgradedToComplete()
    const dispute = createPolarDispute({ orderId: upgrade.id, status: POLAR_DISPUTE_STATUS.WON })
    revokePolarScope(POLAR_SCOPE.DISPUTES)
    vi.spyOn(console, "error").mockReturnValue()

    await deliver({ data: revokePolarLicenseKey(upgradeGrant), type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ tier: LICENSE_TIER.CORE })

    await expect(deliver({ data: dispute, type: LICENSE_WEBHOOK_EVENTS.onDisputeUpdated })).resolves.toBe(HTTP_STATUS.OK)

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.COMPLETE })
    expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.COMPLETE])
    expect(takeProviderRefusals()).toStrictEqual([
      expect.stringContaining(LACKS_DISPUTES_SCOPE),
      expect.stringContaining(LACKS_DISPUTES_SCOPE),
    ])
  })
})
