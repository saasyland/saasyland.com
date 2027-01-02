import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_WEBHOOK_EVENT } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { actAs, startCheckout } from "~/src/modules/license/__test__/fixtures/checkout"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { upgradePriceQuery } from "~/src/modules/license/use-cases/get-upgrade-price"
import type { Order } from "~/src/modules/order/order.types"
import { currentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"

import { signedPolarWebhook } from "~/src/lib/testing/lib/polar"
import { executeQuery } from "~/src/lib/testing/lib/query"
import {
  createPolarOrder,
  grantPolarLicenseKey,
  payPolarCheckout,
  polarLicenseKeyOf,
  refundPolarOrder,
  revokePolarLicenseKey,
  seedPolarCatalogue,
} from "~/src/lib/testing/mocks/polar"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { ROUTES } from "~/src/routes"

const WEBHOOKS_URL = new URL(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`, TESTING.APP_URL)
const CONSENT = { [LICENSE.CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: true }

const STARTER_KIT: Testing["polarProduct"] = {
  id: "00000000-0000-4000-8000-0000000000b1",
  name: "Starter kit",
  price: { amount: 4900, currency: DEFAULT_CURRENCY.CODE },
  recurringInterval: null,
}

const STARTER_KIT_CATALOGUE = {
  licenseKeyBenefits: [{ activationLimit: 1, id: `${STARTER_KIT.id}-license-keys`, prefix: "STARTER", products: [STARTER_KIT] }],
  products: [STARTER_KIT],
} satisfies Testing["polarCatalogue"]

const EVERY_EVENT_ACKNOWLEDGED = [HTTP.STATUS.OK, HTTP.STATUS.OK, HTTP.STATUS.OK, HTTP.STATUS.OK, HTTP.STATUS.OK]

const deliver = async ({
  data,
  type,
}: {
  readonly data: models.BenefitGrantWebhook | models.Order
  readonly type: models.WebhookEventType
}): Promise<number> => {
  const { body, headers } = signedPolarWebhook({ data, secret: env.POLAR_WEBHOOK_SECRET, type })
  const response = await auth.handler(new Request(WEBHOOKS_URL, { body, headers, method: HTTP.METHOD.POST }))

  return response.status
}

const buyLicense = async () => {
  const buyer = await signUpAndVerify()
  const checkout = await startCheckout({ buyer, tier: LICENSE.TIER.CORE })
  const order = payPolarCheckout({ checkoutId: checkout.id, customFieldData: CONSENT })
  await deliver({ data: order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })
  const grant = grantPolarLicenseKey({ order })
  await deliver({ data: grant, type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantCreated })

  return { buyer, grant }
}

const buyStarterKit = (buyer: Testing["checkoutBuyer"]): models.Order =>
  createPolarOrder({ externalCustomerId: buyer.userId, productId: STARTER_KIT.id })

const deliverEveryEventOf = async (paid: models.Order): Promise<number[]> => {
  const grant = grantPolarLicenseKey({ order: paid })

  return [
    await deliver({ data: paid, type: POLAR_WEBHOOK_EVENT.ORDER_CREATED }),
    await deliver({ data: paid, type: POLAR_WEBHOOK_EVENT.ORDER_PAID }),
    await deliver({ data: grant, type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantCreated }),
    await deliver({ data: refundPolarOrder({ amount: paid.net_amount, orderId: paid.id }), type: POLAR_WEBHOOK_EVENT.ORDER_REFUNDED }),
    await deliver({ data: revokePolarLicenseKey(grant), type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantRevoked }),
  ]
}

const licencesOf = (buyer: Testing["checkoutBuyer"]) => db.select().from(license).where(eq(license.userId, buyer.userId))

const copyOf = async ({ buyer, orderId }: { readonly buyer: Testing["checkoutBuyer"]; readonly orderId: Order["select"]["id"] }) => {
  actAs({ buyer })
  const { orders } = await executeQuery(currentOrdersQuery)

  return orders.find(({ id }) => id === orderId)
}

beforeEach(() => {
  seedPolarCatalogue(STARTER_KIT_CATALOGUE)
})

describe("orders for other Polar products", () => {
  it("copies another product's order through its payment and refund, and leaves the buyer's licence, key, emails and upgrade price as they were", async () => {
    const { buyer, grant } = await buyLicense()
    const licences = await licencesOf(buyer)
    const licenseKey = polarLicenseKeyOf(grant)
    const emails = getSentEmails()
    const consoleError = vi.spyOn(console, "error")

    const paid = buyStarterKit(buyer)

    await expect(deliverEveryEventOf(paid)).resolves.toStrictEqual(EVERY_EVENT_ACKNOWLEDGED)
    await expect(licencesOf(buyer)).resolves.toStrictEqual(licences)
    expect(polarLicenseKeyOf(grant)).toStrictEqual(licenseKey)
    expect(getSentEmails()).toStrictEqual(emails)
    expect(consoleError).not.toHaveBeenCalled()

    actAs({ buyer })

    await expect(executeQuery(upgradePriceQuery({ tier: LICENSE.TIER.COMPLETE }))).resolves.toMatchObject({
      upgrade: { credit: LICENSE_TEST_PRICES[LICENSE.TIER.CORE] },
    })
    await expect(copyOf({ buyer, orderId: paid.id })).resolves.toMatchObject({
      checkoutId: paid.checkout_id,
      status: POLAR.ORDER_STATUS.REFUNDED,
    })
  })

  it("grants no licence to an account without one that buys another product", async () => {
    const buyer = await signUpAndVerify()
    const emails = getSentEmails()
    const consoleError = vi.spyOn(console, "error")

    const paid = buyStarterKit(buyer)

    await expect(deliverEveryEventOf(paid)).resolves.toStrictEqual(EVERY_EVENT_ACKNOWLEDGED)
    await expect(licencesOf(buyer)).resolves.toStrictEqual([])
    expect(getSentEmails()).toStrictEqual(emails)
    expect(consoleError).not.toHaveBeenCalled()
    await expect(copyOf({ buyer, orderId: paid.id })).resolves.toMatchObject({
      checkoutId: paid.checkout_id,
      status: POLAR.ORDER_STATUS.REFUNDED,
    })
  })
})
