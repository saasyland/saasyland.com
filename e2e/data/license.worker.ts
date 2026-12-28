import type { models } from "@polar-sh/sdk/2026-10"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LICENSE } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"

import { attempt } from "~/src/lib/errors/result"
import { signedPolarWebhook } from "~/src/lib/testing/lib/polar"
import {
  createGuestPolarOrder,
  createPolarDispute,
  createPolarOrder,
  cutOffPolarLicenseKey,
  grantPolarLicenseKey,
  payPolarCheckout,
  polarCustomerOf,
  polarLicenseKeyGrantOf,
  polarLicenseKeyOf,
  polarOrderOf,
  refundPolarOrder,
  revokePolarLicenseKey,
  seedPolarLicenseKey,
} from "~/src/lib/testing/mocks/polar"
import { applyPolarCheckoutDiscount, polarCheckouts } from "~/src/lib/testing/mocks/polar-checkouts"

import { TEST_LICENSES, TEST_MACHINES_LICENSE } from "~/e2e/data/licenses"
import { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"

const invalid = (error: string): Response => Response.json({ error }, { status: HTTP.STATUS.BAD_REQUEST })

const paidOrderWebhooks = ({ order, secret }: { readonly order: models.Order; readonly secret: string }) => {
  const grant = grantPolarLicenseKey({ order })

  return {
    grantCreated: signedPolarWebhook({ data: grant, secret, type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantCreated }),
    key: polarLicenseKeyOf(grant).key,
    orderId: order.id,
    orderPaid: signedPolarWebhook({ data: order, secret, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid }),
  }
}

export const LICENSE_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.SETUP,

    setup: () => {
      for (const {
        activation: { platform, ...activation },
        key,
        polarLicenseKeyId,
        tier,
        user,
      } of TEST_LICENSES) {
        seedPolarLicenseKey({
          activations: [{ ...activation, meta: { platform } }],
          externalCustomerId: user.id,
          key,
          licenseKeyId: polarLicenseKeyId,
          productId: POLAR_PRODUCT_IDS[tier],
        })
      }

      const { activations, key, polarLicenseKeyId, tier, user } = TEST_MACHINES_LICENSE
      seedPolarLicenseKey({
        activations: activations.map(({ platform, ...activation }) => Object.assign(activation, { meta: { platform } })),
        externalCustomerId: user.id,
        key,
        licenseKeyId: polarLicenseKeyId,
        productId: POLAR_PRODUCT_IDS[tier],
      })
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/checkouts",

    respond: ({ url }) => {
      const customer = url.searchParams.get("customer")
      if (customer) {
        return Promise.resolve(Response.json(polarCheckouts().filter(({ external_customer_id: externalId }) => externalId === customer)))
      }

      return Promise.resolve(Response.json({ error: "A customer external ID is required" }, { status: HTTP.STATUS.BAD_REQUEST }))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/checkout",

    respond: ({ url }) => {
      const checkout = polarCheckouts().find(({ client_secret: secret }) => secret === url.searchParams.get("secret"))
      if (checkout) {
        return Promise.resolve(Response.json(checkout))
      }

      return Promise.resolve(Response.json({ error: "No checkout has that client secret" }, { status: HTTP.STATUS.NOT_FOUND }))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/checkout-discount",

    respond: ({ url }) => {
      const discount = e2eZodSchemas.checkoutDiscount.safeParse(Object.fromEntries(url.searchParams))
      if (!discount.success) {
        return Promise.resolve(invalid("A checkout client secret and a discount code are required"))
      }

      const discounted = attempt(() => applyPolarCheckoutDiscount({ clientSecret: discount.data.secret, code: discount.data.code }))
      if (discounted.ok) {
        return Promise.resolve(Response.json(discounted.value))
      }

      return Promise.resolve(Response.json({ error: discounted.error.message }, { status: HTTP.STATUS.UNPROCESSABLE_CONTENT }))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/purchase",

    respond: ({ env, url }) => {
      const purchase = e2eZodSchemas.tierPurchase.safeParse(Object.fromEntries(url.searchParams))
      if (purchase.success) {
        const order = createPolarOrder({
          externalCustomerId: purchase.data.customer,
          overrides: { custom_field_data: { [LICENSE.CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: true } },
          productId: POLAR_PRODUCT_IDS[purchase.data.tier],
        })
        const secret = env.POLAR_WEBHOOK_SECRET

        return Promise.resolve(
          Response.json({
            ...paidOrderWebhooks({ order, secret }),
            orderRefunded: signedPolarWebhook({
              data: { ...order, refundable_amount: 0, refunded_amount: order.net_amount, status: POLAR.ORDER_STATUS.REFUNDED },
              secret,
              type: LICENSE.WEBHOOK_EVENTS.onOrderRefunded,
            }),
          }),
        )
      }

      return Promise.resolve(
        Response.json({ error: "A customer external ID and a licence tier are required" }, { status: HTTP.STATUS.BAD_REQUEST }),
      )
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/pay",

    respond: ({ env, url }) => {
      const checkoutId = url.searchParams.get("checkout")
      if (checkoutId) {
        const order = payPolarCheckout({ checkoutId, customFieldData: { [LICENSE.CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: true } })

        return Promise.resolve(Response.json(paidOrderWebhooks({ order, secret: env.POLAR_WEBHOOK_SECRET })))
      }

      return Promise.resolve(Response.json({ error: "A checkout ID is required" }, { status: HTTP.STATUS.BAD_REQUEST }))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/guest-purchase",

    respond: ({ env, url }) => {
      const purchase = e2eZodSchemas.guestPurchase.safeParse(Object.fromEntries(url.searchParams))
      if (purchase.success) {
        const { email, name, tier } = purchase.data
        const order = createGuestPolarOrder({ email, name, productId: POLAR_PRODUCT_IDS[tier] })

        return Promise.resolve(Response.json(paidOrderWebhooks({ order, secret: env.POLAR_WEBHOOK_SECRET })))
      }

      return Promise.resolve(invalid("An email address, a name and a licence tier are required"))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/refund",

    respond: ({ env, url }) => {
      const refund = e2eZodSchemas.orderRefund.safeParse(Object.fromEntries(url.searchParams))
      if (refund.success) {
        const { amount, order: orderId } = refund.data
        const order = polarOrderOf(orderId)
        const refunded = refundPolarOrder({ amount: amount ?? order.refundable_amount, orderId })

        return Promise.resolve(
          Response.json(
            signedPolarWebhook({ data: refunded, secret: env.POLAR_WEBHOOK_SECRET, type: LICENSE.WEBHOOK_EVENTS.onOrderRefunded }),
          ),
        )
      }

      return Promise.resolve(invalid("An order ID is required, and an amount is a positive number of minor units"))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/refunded",

    respond: ({ env, url }) => {
      const refunded = e2eZodSchemas.placedOrder.safeParse(Object.fromEntries(url.searchParams))
      if (refunded.success) {
        const data = polarOrderOf(refunded.data.order)

        return Promise.resolve(
          Response.json(signedPolarWebhook({ data, secret: env.POLAR_WEBHOOK_SECRET, type: LICENSE.WEBHOOK_EVENTS.onOrderRefunded })),
        )
      }

      return Promise.resolve(invalid("An order ID is required"))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/revoke",

    respond: ({ env, url }) => {
      const revocation = e2eZodSchemas.placedOrder.safeParse(Object.fromEntries(url.searchParams))
      if (revocation.success) {
        const revoked = revokePolarLicenseKey(polarLicenseKeyGrantOf(revocation.data.order))

        return Promise.resolve(
          Response.json(
            signedPolarWebhook({ data: revoked, secret: env.POLAR_WEBHOOK_SECRET, type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantRevoked }),
          ),
        )
      }

      return Promise.resolve(invalid("An order ID is required"))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/dispute",

    respond: ({ env, url }) => {
      const closed = e2eZodSchemas.orderDispute.safeParse(Object.fromEntries(url.searchParams))
      if (closed.success) {
        const dispute = createPolarDispute({ orderId: closed.data.order, status: closed.data.status })
        const revoked = revokePolarLicenseKey(polarLicenseKeyGrantOf(closed.data.order))
        const secret = env.POLAR_WEBHOOK_SECRET

        return Promise.resolve(
          Response.json({
            disputeUpdated: signedPolarWebhook({ data: dispute, secret, type: LICENSE.WEBHOOK_EVENTS.onDisputeUpdated }),
            grantRevoked: signedPolarWebhook({ data: revoked, secret, type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantRevoked }),
          }),
        )
      }

      return Promise.resolve(invalid("An order ID and the status the dispute closed with are required"))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/cut-off",

    respond: ({ url }) => {
      const cutOff = e2eZodSchemas.licenseKey.safeParse(Object.fromEntries(url.searchParams))
      if (cutOff.success) {
        cutOffPolarLicenseKey(cutOff.data.key)

        return Promise.resolve(new Response(null, { status: HTTP.STATUS.NO_CONTENT }))
      }

      return Promise.resolve(invalid("A licence key is required"))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/customer",

    respond: ({ url }) => {
      const query = e2eZodSchemas.purchaseCustomer.safeParse(Object.fromEntries(url.searchParams))
      if (!query.success) {
        return Promise.resolve(invalid("A customer external ID is required"))
      }

      const customer = polarCustomerOf(query.data.customer)
      if (customer) {
        return Promise.resolve(Response.json({ email: customer.email }))
      }

      return Promise.resolve(Response.json({ error: "No Polar customer has that external ID" }, { status: HTTP.STATUS.NOT_FOUND }))
    },
  },
] as const satisfies readonly E2e["workerEntry"][]
