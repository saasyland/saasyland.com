import { afterEach, describe, expect, it, vi } from "vite-plus/test"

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
import { buyLicense, currentLicense, deliver, emailSubjects, upgradeTo } from "~/src/modules/license/__test__/fixtures/webhooks"
import {
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_EMAIL_PURPOSE,
  LICENSE_STATUS,
  LICENSE_TIER,
  LICENSE_WEBHOOK_EVENTS,
} from "~/src/modules/license/license.constants"

const OLDER = { created_at: "2026-11-01T10:00:00.000Z" }
const NEWER = { created_at: "2026-11-20T10:00:00.000Z" }
const LACKS_DISPUTES_SCOPE = `the token lacks the ${POLAR_SCOPE.DISPUTES} scope`

const upgradedToComplete = async () => {
  const { buyer, grant, order } = await buyLicense(LICENSE_TIER.CORE)
  const before = await currentLicense(buyer)
  const upgrade = await upgradeTo(buyer, LICENSE_TIER.COMPLETE)
  await deliver(LICENSE_WEBHOOK_EVENTS.onOrderPaid, upgrade.order)
  const upgradeGrant = grantPolarLicenseKey(upgrade.order)
  await deliver(LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated, upgradeGrant)

  return { before, buyer, grant, order, upgrade: upgrade.order, upgradeGrant }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("payment disputes", () => {
  it("ends the licence once, however often and in whatever order Polar delivers the events of a won and a later lost dispute", async () => {
    const { buyer, grant, order } = await buyLicense()
    const won = createPolarDispute(order.id, POLAR_DISPUTE_STATUS.WON, OLDER)
    const lost = createPolarDispute(order.id, POLAR_DISPUTE_STATUS.LOST, NEWER)
    const revoked = revokePolarLicenseKey(grant)

    for (const [type, data] of [
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, lost],
      [LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, won],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, lost],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, won],
      [LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
    ] as const) {
      expect(await deliver(type, data)).toBe(HTTP_STATUS.OK)
    }

    expect(await currentLicense(buyer)).toMatchObject({ status: LICENSE_STATUS.REVOKED })
    expect(polarLicenseKeyOf(grant).status).toBe(POLAR_LICENSE_KEY_STATUS.REVOKED)
    expect(emailSubjects(buyer.account.email, LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE)).toStrictEqual([
      "Your SaaSy Land Core licence is no longer active",
    ])
  })

  it("keeps the licence without an email, however often and in whatever order Polar delivers the events of a lost and a later won dispute", async () => {
    const { buyer, grant, order } = await buyLicense()
    const lost = createPolarDispute(order.id, POLAR_DISPUTE_STATUS.LOST, OLDER)
    const won = createPolarDispute(order.id, POLAR_DISPUTE_STATUS.WON, NEWER)
    const revoked = revokePolarLicenseKey(grant)

    for (const [type, data] of [
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, won],
      [LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, lost],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, won],
      [LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, lost],
      [LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked],
    ] as const) {
      expect(await deliver(type, data)).toBe(HTTP_STATUS.OK)
    }

    expect(await currentLicense(buyer)).toMatchObject({ status: LICENSE_STATUS.ACTIVE })
    expect(polarLicenseKeyOf(grant).status).toBe(POLAR_LICENSE_KEY_STATUS.GRANTED)
    expect(emailSubjects(buyer.account.email, LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE)).toStrictEqual([])
  })
})

describe("payment disputes on upgrades", () => {
  it("puts the licence back on its earlier tier and machine limit when a dispute on the upgrade is lost, tells the buyer once and never upgrades it again", async () => {
    const { before, buyer, grant, order, upgrade, upgradeGrant } = await upgradedToComplete()
    const dispute = createPolarDispute(upgrade.id, POLAR_DISPUTE_STATUS.LOST)
    const revoked = revokePolarLicenseKey(upgradeGrant)

    expect(await deliver(LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, dispute)).toBe(HTTP_STATUS.OK)
    expect(await deliver(LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked, revoked)).toBe(HTTP_STATUS.OK)
    expect(await deliver(LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, dispute)).toBe(HTTP_STATUS.OK)
    expect(await deliver(LICENSE_WEBHOOK_EVENTS.onOrderPaid, upgrade)).toBe(HTTP_STATUS.OK)

    expect(await currentLicense(buyer)).toMatchObject({
      key: before?.key,
      polarOrderId: order.id,
      status: LICENSE_STATUS.ACTIVE,
      tier: LICENSE_TIER.CORE,
    })
    expect(polarLicenseKeyOf(grant)).toMatchObject({
      limit_activations: LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE],
      status: POLAR_LICENSE_KEY_STATUS.GRANTED,
    })
    expect(emailSubjects(buyer.account.email, LICENSE_EMAIL_PURPOSE.UPGRADE_REVOCATION_NOTICE)).toStrictEqual([
      "Your SaaSy Land upgrade to Complete is no longer active",
    ])
    expect(emailSubjects(buyer.account.email, LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE)).toStrictEqual([])
  })

  it("applies the upgrade again when the seller wins the dispute on it after Polar revoked the upgrade's key", async () => {
    const { buyer, grant, upgrade, upgradeGrant } = await upgradedToComplete()
    const dispute = createPolarDispute(upgrade.id, POLAR_DISPUTE_STATUS.WON)
    revokePolarScope(POLAR_SCOPE.DISPUTES)
    vi.spyOn(console, "error").mockImplementation(() => {})

    await deliver(LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked, revokePolarLicenseKey(upgradeGrant))
    expect(await currentLicense(buyer)).toMatchObject({ tier: LICENSE_TIER.CORE })

    expect(await deliver(LICENSE_WEBHOOK_EVENTS.onDisputeUpdated, dispute)).toBe(HTTP_STATUS.OK)

    expect(await currentLicense(buyer)).toMatchObject({ status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.COMPLETE })
    expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.COMPLETE])
    expect(takeProviderRefusals()).toStrictEqual([
      expect.stringContaining(LACKS_DISPUTES_SCOPE),
      expect.stringContaining(LACKS_DISPUTES_SCOPE),
    ])
  })
})
