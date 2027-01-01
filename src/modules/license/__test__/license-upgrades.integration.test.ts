import type { models } from "@polar-sh/sdk/2026-10"
import { describe, expect, it } from "vite-plus/test"

import { signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { refreshPriceSnapshot } from "~/src/integrations/polar/polar.prices"
import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { RETURN_PATH, actAs, startCheckout } from "~/src/modules/license/__test__/fixtures/checkout"
import { LICENSE_TEST_PRICES, listPrice, regionalPrice } from "~/src/modules/license/__test__/fixtures/polar-product"
import { buyLicense, currentLicense, deliver, emailSubjects, paidOrder, upgradeTo } from "~/src/modules/license/__test__/fixtures/webhooks"
import { LICENSE } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { upgradePriceQuery } from "~/src/modules/license/use-cases/get-upgrade-price"
import { startCheckoutMutation } from "~/src/modules/license/use-cases/start-checkout"
import { ORDER } from "~/src/modules/order/order.constants"

import { executeMutation, executeQuery } from "~/src/lib/testing/lib/query"
import {
  activatePolarLicenseKey,
  createPolarOrder,
  grantPolarLicenseKey,
  polarLicenseKeyOf,
  refundPolarOrder,
  setPolarProductPrice,
} from "~/src/lib/testing/mocks/polar"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

const INCLUDED_VAT_RATE = 0.23
const copyPolarOrder = (data: models.Order): Promise<number> => deliver({ data, type: POLAR_WEBHOOK_EVENT.ORDER_UPDATED })

const priceOf = async ({
  browser = {},
  buyer,
  tier,
}: {
  readonly browser?: Testing["browserState"]
  readonly buyer: Testing["checkoutBuyer"]
  readonly tier: License["select"]["tier"]
}) => {
  actAs({ ...browser, buyer })
  const { upgrade } = await executeQuery(upgradePriceQuery({ tier }))

  return upgrade
}

describe("upgrade prices", () => {
  it("prices an upgrade at the higher tier's price less what the buyer has paid for the licence", async () => {
    const { buyer } = await buyLicense({ tier: LICENSE.TIER.CORE })

    await expect(priceOf({ buyer, tier: LICENSE.TIER.COMPLETE })).resolves.toStrictEqual({
      amount: LICENSE_TEST_PRICES[LICENSE.TIER.COMPLETE] - LICENSE_TEST_PRICES[LICENSE.TIER.CORE],
      credit: LICENSE_TEST_PRICES[LICENSE.TIER.CORE],
      fromTier: LICENSE.TIER.CORE,
      price: LICENSE_TEST_PRICES[LICENSE.TIER.COMPLETE],
    })
  })

  it("charges a regional buyer the regional price of the higher tier less the regional price paid", async () => {
    const browser = { country: "IN" }
    const { buyer } = await buyLicense({ browser, tier: LICENSE.TIER.CORE })

    const upgrade = await priceOf({ browser, buyer, tier: LICENSE.TIER.AGENCY })

    expect(upgrade).toMatchObject({
      amount:
        (regionalPrice({ country: "IN", tier: LICENSE.TIER.AGENCY }) - regionalPrice({ country: "IN", tier: LICENSE.TIER.CORE })) / 100,
    })
  })

  it("asks nothing more of a buyer who has already paid what the higher tier costs them", async () => {
    const { buyer } = await buyLicense({ tier: LICENSE.TIER.CORE })

    await expect(priceOf({ browser: { country: "UA" }, buyer, tier: LICENSE.TIER.COMPLETE })).resolves.toMatchObject({ amount: 0 })
  })

  it("asks nothing when less than Polar's minimum price is left to pay", async () => {
    const { buyer, order } = await buyLicense({ tier: LICENSE.TIER.CORE })
    const almost = listPrice(LICENSE.TIER.COMPLETE) - order.net_amount - POLAR.PRICE.MINIMUM_AMOUNT + 1
    await copyPolarOrder(
      createPolarOrder({
        externalCustomerId: buyer.userId,
        overrides: { net_amount: almost, subtotal_amount: almost, total_amount: almost },
        productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE],
      }),
    )

    await expect(priceOf({ buyer, tier: LICENSE.TIER.COMPLETE })).resolves.toMatchObject({ amount: 0 })
  })

  it("counts only paid licence orders in US dollars, less what was refunded", async () => {
    const { buyer, order } = await buyLicense({ tier: LICENSE.TIER.CORE })
    const half = Math.floor(order.net_amount / 2)
    await deliver({ data: refundPolarOrder({ amount: half, orderId: order.id }), type: LICENSE.WEBHOOK_EVENTS.onOrderRefunded })
    await copyPolarOrder(
      createPolarOrder({
        externalCustomerId: buyer.userId,
        overrides: { currency: TESTING.POLAR_CURRENCY.EURO },
        productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE],
      }),
    )
    await copyPolarOrder(
      createPolarOrder({
        externalCustomerId: buyer.userId,
        overrides: { status: POLAR.ORDER_STATUS.PENDING },
        productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE],
      }),
    )

    await expect(priceOf({ buyer, tier: LICENSE.TIER.COMPLETE })).resolves.toMatchObject({ credit: (order.net_amount - half) / 100 })
  })

  it("credits a price that included tax at what it charged, less what was refunded of it and of its tax", async () => {
    const { buyer, order } = await buyLicense({ tier: LICENSE.TIER.CORE })
    const tax = Math.round(order.subtotal_amount - order.subtotal_amount / (1 + INCLUDED_VAT_RATE))
    const refunded = { refunded_amount: Math.floor((order.subtotal_amount - tax) / 2), refunded_tax_amount: Math.floor(tax / 2) }
    const taxed = { ...refunded, net_amount: order.subtotal_amount - tax, status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED, tax_amount: tax }
    await copyPolarOrder(
      createPolarOrder({ externalCustomerId: buyer.userId, overrides: taxed, productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE] }),
    )
    const kept = order.subtotal_amount - refunded.refunded_amount - refunded.refunded_tax_amount

    await expect(priceOf({ buyer, tier: LICENSE.TIER.COMPLETE })).resolves.toMatchObject({
      credit: fromMinorUnits({ currency: DEFAULT_CURRENCY.CODE, minorUnits: order.net_amount + kept }),
    })
  })

  it("offers no upgrade to the tier the licence already has or to a lower one", async () => {
    const tier = LICENSE.TIER.CORE
    const { buyer } = await buyLicense({ tier: LICENSE.TIER.COMPLETE })

    await expect(priceOf({ buyer, tier })).resolves.toBeUndefined()
    await expect(priceOf({ buyer, tier: LICENSE.TIER.COMPLETE })).resolves.toBeUndefined()

    actAs({ buyer })

    await expect(
      executeMutation({
        options: startCheckoutMutation,
        variables: { locale: I18N.SUPPORTED_LOCALE.EN_US, returnPath: RETURN_PATH, tier },
      }),
    ).rejects.toThrow(ERROR_CODES.LICENSE_ACTIVE.code)
  })

  it("offers no upgrade before the key is issued, or to an account without a licence", async () => {
    const buyer = await signUpAndVerify()

    await expect(priceOf({ buyer, tier: LICENSE.TIER.COMPLETE })).resolves.toBeUndefined()

    const order = await paidOrder({ buyer, tier: LICENSE.TIER.CORE })
    await deliver({ data: order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })

    await expect(priceOf({ buyer, tier: LICENSE.TIER.COMPLETE })).resolves.toBeUndefined()
  })
})

describe("the upgrade of a licence", () => {
  it("opens a checkout for the difference that names the licence it upgrades", async () => {
    const { buyer, order } = await buyLicense({ tier: LICENSE.TIER.CORE })

    const checkout = await startCheckout({ buyer, tier: LICENSE.TIER.COMPLETE })

    expect(checkout).toMatchObject({
      allow_discount_codes: false,
      metadata: {
        [ORDER.CHECKOUT.METADATA.LOCALE]: I18N.SUPPORTED_LOCALE.EN_US,
        [LICENSE.CHECKOUT_METADATA.UPGRADE_FROM_ORDER]: order.id,
        [LICENSE.CHECKOUT_METADATA.UPGRADE_FROM_TIER]: LICENSE.TIER.CORE,
      },
      net_amount: listPrice(LICENSE.TIER.COMPLETE) - listPrice(LICENSE.TIER.CORE),
      product_id: POLAR_PRODUCT_IDS[LICENSE.TIER.COMPLETE],
    })
  })

  it("charges what is left to pay even when it equals the price the tier had before it changed in Polar", async () => {
    const { buyer, order } = await buyLicense({ tier: LICENSE.TIER.CORE })
    const productId = POLAR_PRODUCT_IDS[LICENSE.TIER.COMPLETE]
    setPolarProductPrice({ amount: listPrice(LICENSE.TIER.COMPLETE) + order.net_amount, productId })
    await refreshPriceSnapshot()

    const checkout = await startCheckout({ buyer, tier: LICENSE.TIER.COMPLETE })

    expect(checkout).toMatchObject({ net_amount: listPrice(LICENSE.TIER.COMPLETE), product_id: productId })
  })

  it("moves the paid upgrade's licence to the higher tier with its key and machines, and disables the upgrade's own key", async () => {
    const { buyer, grant, order } = await buyLicense({ tier: LICENSE.TIER.CORE })
    const laptop = activatePolarLicenseKey({ grant, label: "Laptop" })
    const before = await currentLicense(buyer)

    const upgrade = await upgradeTo({ buyer, tier: LICENSE.TIER.COMPLETE })

    await expect(deliver({ data: upgrade.order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })).resolves.toBe(HTTP.STATUS.OK)

    const upgradeGrant = grantPolarLicenseKey({ order: upgrade.order })

    await expect(deliver({ data: upgradeGrant, type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantCreated })).resolves.toBe(HTTP.STATUS.OK)

    await expect(currentLicense(buyer)).resolves.toMatchObject({
      key: before?.key,
      polarLicenseKeyId: before?.polarLicenseKeyId,
      polarOrderId: order.id,
      status: LICENSE.STATUS.ACTIVE,
      tier: LICENSE.TIER.COMPLETE,
    })
    expect(polarLicenseKeyOf(grant)).toMatchObject({
      activations: [laptop],
      limit_activations: LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.COMPLETE],
      status: POLAR.LICENSE_KEY_STATUS.GRANTED,
    })
    expect(polarLicenseKeyOf(upgradeGrant).status).toBe(POLAR.LICENSE_KEY_STATUS.DISABLED)

    const confirmations = getSentEmails(buyer.account.email).filter(
      ({ idempotencyKey }) => idempotencyKey?.startsWith(`${LICENSE.EMAIL_PURPOSE.PURCHASE_CONFIRMATION}/`) === true,
    )

    expect(confirmations.map(({ subject }) => matchedText(subject))).toStrictEqual([
      "Your SaaSy Land Core licence",
      "Your SaaSy Land Complete licence",
    ])
  })

  it("keeps the higher tier when Polar delivers the upgrade again, and when an older upgrade arrives after a newer one", async () => {
    const { buyer } = await buyLicense({ tier: LICENSE.TIER.CORE })
    const toComplete = await upgradeTo({ buyer, tier: LICENSE.TIER.COMPLETE })
    await deliver({ data: toComplete.order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })
    const toAgency = await upgradeTo({ buyer, tier: LICENSE.TIER.AGENCY })
    await deliver({ data: toAgency.order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })

    await deliver({ data: toComplete.order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ tier: LICENSE.TIER.AGENCY })

    await deliver({
      data: refundPolarOrder({ amount: toComplete.order.net_amount, orderId: toComplete.order.id }),
      type: LICENSE.WEBHOOK_EVENTS.onOrderRefunded,
    })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.AGENCY })
  })

  it("accepts the first order when Polar delivers it again after the upgrade, and confirms neither purchase twice", async () => {
    const { buyer, order } = await buyLicense({ tier: LICENSE.TIER.CORE })
    const upgrade = await upgradeTo({ buyer, tier: LICENSE.TIER.COMPLETE })
    await deliver({ data: upgrade.order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })

    await expect(deliver({ data: order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })).resolves.toBe(HTTP.STATUS.OK)

    await expect(currentLicense(buyer)).resolves.toMatchObject({ polarOrderId: order.id, tier: LICENSE.TIER.COMPLETE })
    expect(emailSubjects({ email: buyer.account.email, purpose: LICENSE.EMAIL_PURPOSE.PURCHASE_CONFIRMATION })).toStrictEqual([
      "Your SaaSy Land Core licence",
      "Your SaaSy Land Complete licence",
    ])
  })

  it("returns the licence to its earlier tier and machine limit when the upgrade is refunded in full, and tells the buyer", async () => {
    const { buyer, grant } = await buyLicense({ tier: LICENSE.TIER.CORE })
    const upgrade = await upgradeTo({ buyer, tier: LICENSE.TIER.COMPLETE })
    await deliver({ data: upgrade.order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })

    await deliver({
      data: refundPolarOrder({ amount: upgrade.order.net_amount, orderId: upgrade.order.id }),
      type: LICENSE.WEBHOOK_EVENTS.onOrderRefunded,
    })

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.CORE })
    expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE])
    expect(getSentEmails(buyer.account.email).at(-1)?.idempotencyKey).toContain(LICENSE.EMAIL_PURPOSE.UPGRADE_REFUND_NOTICE)
  })

  it("never upgrades a licence whose upgrade order was refunded before its payment arrived, and confirms no upgrade", async () => {
    const { buyer, grant } = await buyLicense({ tier: LICENSE.TIER.CORE })
    const upgrade = await upgradeTo({ buyer, tier: LICENSE.TIER.COMPLETE })

    await deliver({
      data: refundPolarOrder({ amount: upgrade.order.net_amount, orderId: upgrade.order.id }),
      type: LICENSE.WEBHOOK_EVENTS.onOrderRefunded,
    })

    await expect(deliver({ data: upgrade.order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })).resolves.toBe(HTTP.STATUS.OK)

    await expect(currentLicense(buyer)).resolves.toMatchObject({ status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.CORE })
    expect(polarLicenseKeyOf(grant).limit_activations).toBe(LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE])
    expect(emailSubjects({ email: buyer.account.email, purpose: LICENSE.EMAIL_PURPOSE.PURCHASE_CONFIRMATION })).toStrictEqual([
      "Your SaaSy Land Core licence",
    ])
  })

  it("grants a paid upgrade whose licence was refunded meanwhile as a licence of its own", async () => {
    const { buyer, order } = await buyLicense({ tier: LICENSE.TIER.CORE })
    const upgrade = await upgradeTo({ buyer, tier: LICENSE.TIER.COMPLETE })
    await deliver({ data: refundPolarOrder({ amount: order.net_amount, orderId: order.id }), type: LICENSE.WEBHOOK_EVENTS.onOrderRefunded })

    await deliver({ data: upgrade.order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })

    await expect(currentLicense(buyer)).resolves.toMatchObject({
      polarOrderId: upgrade.order.id,
      status: LICENSE.STATUS.ACTIVE,
      tier: LICENSE.TIER.COMPLETE,
    })
  })
})
