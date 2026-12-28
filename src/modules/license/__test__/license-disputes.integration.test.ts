import { describe, expect, it, vi } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Testing } from "~/src/modules/_core/types/testing"
import { actAs } from "~/src/modules/license/__test__/fixtures/checkout"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { buyLicense, currentLicense, deliver, emailSubjects, paidOrder, upgradeTo } from "~/src/modules/license/__test__/fixtures/webhooks"
import { LICENSE } from "~/src/modules/license/license.constants"
import { upgradePriceQuery } from "~/src/modules/license/use-cases/get-upgrade-price"

import { executeQuery } from "~/src/lib/testing/lib/query"
import {
  createPolarDispute,
  grantPolarLicenseKey,
  polarLicenseKeyOf,
  revokePolarLicenseKey,
  revokePolarScope,
} from "~/src/lib/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"

const OLDER = { created_at: "2026-11-01T10:00:00.000Z" }
const NEWER = { created_at: "2026-11-20T10:00:00.000Z" }
const LACKS_DISPUTES_SCOPE = `the token lacks the ${POLAR.SCOPE.DISPUTES} scope`

const upgradedToComplete = async () => {
  const { buyer, grant, order } = await buyLicense({ tier: LICENSE.TIER.CORE })
  const before = await currentLicense(buyer)
  const upgrade = await upgradeTo({ buyer, tier: LICENSE.TIER.COMPLETE })
  await deliver({ data: upgrade.order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })
  const upgradeGrant = grantPolarLicenseKey({ order: upgrade.order })
  await deliver({ data: upgradeGrant, type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantCreated })

  return { before, buyer, grant, order, upgrade: upgrade.order, upgradeGrant }
}

const upgradeCredit = async (buyer: Testing["checkoutBuyer"]): Promise<number | undefined> => {
  actAs({ buyer })
  const { upgrade } = await executeQuery(upgradePriceQuery({ tier: LICENSE.TIER.COMPLETE }))

  return upgrade?.credit
}

describe("payment disputes", () => {
  it("ends the licence once, however often and in whatever order Polar delivers the events of a won and a later lost dispute", async () => {
    const { buyer, grant, order } = await buyLicense()
    const won = createPolarDispute({ fields: OLDER, orderId: order.id, status: POLAR.DISPUTE.STATUS.WON })
    const lost = createPolarDispute({ fields: NEWER, orderId: order.id, status: POLAR.DISPUTE.STATUS.LOST })
    const revoked = revokePolarLicenseKey(grant)

    await Array.fromAsync(
      [
        [LICENSE.WEBHOOK_EVENTS.onDisputeUpdated, lost],
        [LICENSE.WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
        [LICENSE.WEBHOOK_EVENTS.onDisputeUpdated, won],
        [LICENSE.WEBHOOK_EVENTS.onDisputeUpdated, lost],
        [LICENSE.WEBHOOK_EVENTS.onDisputeUpdated, won],
        [LICENSE.WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
      ] as const,
      ([type, data]) => expect(deliver({ data, type })).resolves.toBe(HTTP.STATUS.OK),
    )

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE.STATUS.REVOKED })
    expect(polarLicenseKeyOf(grant).status).toBe(POLAR.LICENSE_KEY_STATUS.REVOKED)
    expect(emailSubjects({ email: buyer.account.email, purpose: LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE })).toStrictEqual([
      "Your SaaSy Land Core licence is no longer active",
    ])
  })

  it("keeps the licence without an email, however often and in whatever order Polar delivers the events of a lost and a later won dispute", async () => {
    const { buyer, grant, order } = await buyLicense()
    const lost = createPolarDispute({ fields: OLDER, orderId: order.id, status: POLAR.DISPUTE.STATUS.LOST })
    const won = createPolarDispute({ fields: NEWER, orderId: order.id, status: POLAR.DISPUTE.STATUS.WON })
    const revoked = revokePolarLicenseKey(grant)

    await Array.fromAsync(
      [
        [LICENSE.WEBHOOK_EVENTS.onDisputeUpdated, won],
        [LICENSE.WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
        [LICENSE.WEBHOOK_EVENTS.onDisputeUpdated, lost],
        [LICENSE.WEBHOOK_EVENTS.onDisputeUpdated, won],
        [LICENSE.WEBHOOK_EVENTS.onDisputeUpdated, lost],
        [LICENSE.WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
      ] as const,
      ([type, data]) => expect(deliver({ data, type })).resolves.toBe(HTTP.STATUS.OK),
    )

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE.STATUS.ACTIVE })
    expect(polarLicenseKeyOf(grant).status).toBe(POLAR.LICENSE_KEY_STATUS.GRANTED)
    expect(emailSubjects({ email: buyer.account.email, purpose: LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE })).toStrictEqual([])
  })
})

describe("payment disputes on an earlier purchase", () => {
  it("credits no upgrade with an order whose dispute the seller lost, and credits it again once a later dispute is won", async () => {
    const first = await buyLicense({ tier: LICENSE.TIER.CORE })
    const { buyer } = first
    const lost = createPolarDispute({ fields: OLDER, orderId: first.order.id, status: POLAR.DISPUTE.STATUS.LOST })
    await deliver({ data: lost, type: LICENSE.WEBHOOK_EVENTS.onDisputeUpdated })
    const second = await paidOrder({ buyer, tier: LICENSE.TIER.CORE })
    await deliver({ data: second, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })
    await deliver({ data: grantPolarLicenseKey({ order: second }), type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantCreated })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ polarOrderId: second.id, status: LICENSE.STATUS.ACTIVE })
    await expect(upgradeCredit(buyer)).resolves.toBe(LICENSE_TEST_PRICES[LICENSE.TIER.CORE])

    const won = createPolarDispute({ fields: NEWER, orderId: first.order.id, status: POLAR.DISPUTE.STATUS.WON })

    await expect(deliver({ data: won, type: LICENSE.WEBHOOK_EVENTS.onDisputeUpdated })).resolves.toBe(HTTP.STATUS.OK)

    await expect(currentLicense(buyer)).resolves.toMatchObject({ polarOrderId: second.id, tier: LICENSE.TIER.CORE })
    await expect(upgradeCredit(buyer)).resolves.toBe(2 * LICENSE_TEST_PRICES[LICENSE.TIER.CORE])
  })
})

describe("payment disputes on upgrades", () => {
  it("puts the licence back on its earlier tier and machine limit when a dispute on the upgrade is lost, tells the buyer once and never upgrades it again", async () => {
    const { before, buyer, grant, order, upgrade, upgradeGrant } = await upgradedToComplete()
    const dispute = createPolarDispute({ orderId: upgrade.id, status: POLAR.DISPUTE.STATUS.LOST })
    const revoked = revokePolarLicenseKey(upgradeGrant)

    await expect(deliver({ data: dispute, type: LICENSE.WEBHOOK_EVENTS.onDisputeUpdated })).resolves.toBe(HTTP.STATUS.OK)
    await expect(deliver({ data: revoked, type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantRevoked })).resolves.toBe(HTTP.STATUS.OK)
    await expect(deliver({ data: dispute, type: LICENSE.WEBHOOK_EVENTS.onDisputeUpdated })).resolves.toBe(HTTP.STATUS.OK)
    await expect(deliver({ data: upgrade, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })).resolves.toBe(HTTP.STATUS.OK)

    await expect(currentLicense(buyer)).resolves.toMatchObject({
      key: before?.key,
      polarOrderId: order.id,
      status: LICENSE.STATUS.ACTIVE,
      tier: LICENSE.TIER.CORE,
    })
    expect(polarLicenseKeyOf(grant)).toMatchObject({
      limit_activations: LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE],
      status: POLAR.LICENSE_KEY_STATUS.GRANTED,
    })
    expect(emailSubjects({ email: buyer.account.email, purpose: LICENSE.EMAIL_PURPOSE.UPGRADE_REVOCATION_NOTICE })).toStrictEqual([
      "Your SaaSy Land upgrade to Complete is no longer active",
    ])
    expect(emailSubjects({ email: buyer.account.email, purpose: LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE })).toStrictEqual([])
  })

  it("applies the upgrade again when the seller wins the dispute on it after Polar revoked the upgrade's key", async () => {
    const { buyer, grant, upgrade, upgradeGrant } = await upgradedToComplete()
    const dispute = createPolarDispute({ orderId: upgrade.id, status: POLAR.DISPUTE.STATUS.WON })
    revokePolarScope(POLAR.SCOPE.DISPUTES)
    vi.spyOn(console, "error").mockReturnValue()

    await deliver({ data: revokePolarLicenseKey(upgradeGrant), type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantRevoked })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ tier: LICENSE.TIER.CORE })

    await expect(deliver({ data: dispute, type: LICENSE.WEBHOOK_EVENTS.onDisputeUpdated })).resolves.toBe(HTTP.STATUS.OK)

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.COMPLETE })
    expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.COMPLETE])
    expect(takeProviderRefusals()).toStrictEqual([
      expect.stringContaining(LACKS_DISPUTES_SCOPE),
      expect.stringContaining(LACKS_DISPUTES_SCOPE),
    ])
  })
})
