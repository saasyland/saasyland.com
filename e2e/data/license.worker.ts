import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { signedPolarWebhook } from "~/src/platform/testing/lib/polar"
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
} from "~/src/platform/testing/mocks/polar"
import { applyPolarCheckoutDiscount, polarCheckouts } from "~/src/platform/testing/mocks/polar-checkouts"

import { POLAR_DISPUTE_STATUSES, POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LICENSE_CHECKOUT_FIELD, LICENSE_TIERS, LICENSE_WEBHOOK_EVENTS } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"

import { attempt } from "~/src/lib/result"

import { TEST_LICENSES, TEST_MACHINES_LICENSE } from "~/e2e/data/licenses"
import { TEST_WORKER_KIND, type TestWorkerEntry } from "~/e2e/data/worker"

const purchaseSchema = zod.object({ customer: zod.string().min(1), tier: zod.enum(LICENSE_TIERS) })

const guestPurchaseSchema = zod.object({ email: zod.email(), name: zod.string().min(1), tier: zod.enum(LICENSE_TIERS) })

const refundSchema = zod.object({ amount: zod.coerce.number().int().positive().optional(), order: zod.string().min(1) })

const orderSchema = zod.object({ order: zod.string().min(1) })

const disputeSchema = orderSchema.extend({ status: zod.enum(POLAR_DISPUTE_STATUSES) })

const keySchema = zod.object({ key: zod.string().min(1) })

const checkoutDiscountSchema = zod.object({ code: zod.string().min(1), secret: zod.string().min(1) })
const customerSchema = zod.object({ customer: zod.string().min(1) })

const invalid = (error: string): Response => Response.json({ error }, { status: HTTP_STATUS.BAD_REQUEST })

const paidOrderWebhooks = ({ order, secret }: { readonly order: models.Order; readonly secret: string }) => {
  const grant = grantPolarLicenseKey({ order })

  return {
    grantCreated: signedPolarWebhook({ data: grant, secret, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated }),
    key: polarLicenseKeyOf(grant).key,
    orderId: order.id,
    orderPaid: signedPolarWebhook({ data: order, secret, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid }),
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
      const customer = url.searchParams.get("customer") ?? ""
      if (customer.length === 0) {
        return Promise.resolve(Response.json({ error: "A customer external ID is required" }, { status: HTTP_STATUS.BAD_REQUEST }))
      }

      return Promise.resolve(Response.json(polarCheckouts().filter(({ external_customer_id: externalId }) => externalId === customer)))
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

      return Promise.resolve(Response.json({ error: "No checkout has that client secret" }, { status: HTTP_STATUS.NOT_FOUND }))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/checkout-discount",

    respond: ({ url }) => {
      const discount = checkoutDiscountSchema.safeParse(Object.fromEntries(url.searchParams))
      if (!discount.success) {
        return Promise.resolve(invalid("A checkout client secret and a discount code are required"))
      }

      const discounted = attempt(() => applyPolarCheckoutDiscount({ clientSecret: discount.data.secret, code: discount.data.code }))
      if (discounted.ok) {
        return Promise.resolve(Response.json(discounted.value))
      }

      return Promise.resolve(Response.json({ error: discounted.error.message }, { status: HTTP_STATUS.UNPROCESSABLE_CONTENT }))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/purchase",

    respond: ({ env, url }) => {
      const purchase = purchaseSchema.safeParse(Object.fromEntries(url.searchParams))
      if (purchase.success) {
        const order = createPolarOrder({
          externalCustomerId: purchase.data.customer,
          overrides: { custom_field_data: { [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: true } },
          productId: POLAR_PRODUCT_IDS[purchase.data.tier],
        })
        const secret = env.POLAR_WEBHOOK_SECRET

        return Promise.resolve(
          Response.json({
            ...paidOrderWebhooks({ order, secret }),
            orderRefunded: signedPolarWebhook({
              data: { ...order, refundable_amount: 0, refunded_amount: order.net_amount, status: POLAR_ORDER_STATUS.REFUNDED },
              secret,
              type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded,
            }),
          }),
        )
      }

      return Promise.resolve(
        Response.json({ error: "A customer external ID and a licence tier are required" }, { status: HTTP_STATUS.BAD_REQUEST }),
      )
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/pay",

    respond: ({ env, url }) => {
      const checkoutId = url.searchParams.get("checkout") ?? ""
      if (checkoutId.length === 0) {
        return Promise.resolve(Response.json({ error: "A checkout ID is required" }, { status: HTTP_STATUS.BAD_REQUEST }))
      }

      const order = payPolarCheckout({ checkoutId, customFieldData: { [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: true } })

      return Promise.resolve(Response.json(paidOrderWebhooks({ order, secret: env.POLAR_WEBHOOK_SECRET })))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/guest-purchase",

    respond: ({ env, url }) => {
      const purchase = guestPurchaseSchema.safeParse(Object.fromEntries(url.searchParams))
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
      const refund = refundSchema.safeParse(Object.fromEntries(url.searchParams))
      if (refund.success) {
        const { amount, order: orderId } = refund.data
        const order = polarOrderOf(orderId)
        const refunded = refundPolarOrder({ amount: amount ?? order.refundable_amount, orderId })

        return Promise.resolve(
          Response.json(
            signedPolarWebhook({ data: refunded, secret: env.POLAR_WEBHOOK_SECRET, type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded }),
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
      const refunded = orderSchema.safeParse(Object.fromEntries(url.searchParams))
      if (refunded.success) {
        const data = polarOrderOf(refunded.data.order)

        return Promise.resolve(
          Response.json(signedPolarWebhook({ data, secret: env.POLAR_WEBHOOK_SECRET, type: LICENSE_WEBHOOK_EVENTS.onOrderRefunded })),
        )
      }

      return Promise.resolve(invalid("An order ID is required"))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/revoke",

    respond: ({ env, url }) => {
      const revocation = orderSchema.safeParse(Object.fromEntries(url.searchParams))
      if (revocation.success) {
        const revoked = revokePolarLicenseKey(polarLicenseKeyGrantOf(revocation.data.order))

        return Promise.resolve(
          Response.json(
            signedPolarWebhook({ data: revoked, secret: env.POLAR_WEBHOOK_SECRET, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked }),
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
      const closed = disputeSchema.safeParse(Object.fromEntries(url.searchParams))
      if (closed.success) {
        const dispute = createPolarDispute({ orderId: closed.data.order, status: closed.data.status })
        const revoked = revokePolarLicenseKey(polarLicenseKeyGrantOf(closed.data.order))
        const secret = env.POLAR_WEBHOOK_SECRET

        return Promise.resolve(
          Response.json({
            disputeUpdated: signedPolarWebhook({ data: dispute, secret, type: LICENSE_WEBHOOK_EVENTS.onDisputeUpdated }),
            grantRevoked: signedPolarWebhook({ data: revoked, secret, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantRevoked }),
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
      const cutOff = keySchema.safeParse(Object.fromEntries(url.searchParams))
      if (cutOff.success) {
        cutOffPolarLicenseKey(cutOff.data.key)

        return Promise.resolve(new Response(null, { status: HTTP_STATUS.NO_CONTENT }))
      }

      return Promise.resolve(invalid("A licence key is required"))
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/polar/customer",

    respond: ({ url }) => {
      const query = customerSchema.safeParse(Object.fromEntries(url.searchParams))
      if (!query.success) {
        return Promise.resolve(invalid("A customer external ID is required"))
      }

      const customer = polarCustomerOf(query.data.customer)
      if (customer) {
        return Promise.resolve(Response.json({ email: customer.email }))
      }

      return Promise.resolve(Response.json({ error: "No Polar customer has that external ID" }, { status: HTTP_STATUS.NOT_FOUND }))
    },
  },
] as const satisfies readonly TestWorkerEntry[]
