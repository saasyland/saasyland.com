import { env } from "cloudflare:workers"

import { isNotFound } from "@tanstack/react-router"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_DASHBOARD_HOSTS, polarServerOf } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"
import { TAXED_ORDER, orderRow } from "~/src/modules/order/__test__/fixtures/order"
import {
  ADMIN_ID,
  BUYER_ID,
  LAUNCH_DISCOUNT,
  ORDERS,
  ORDER_USERS,
  PAID_CORE,
  PARTNER_DISCOUNT,
  PENDING_CORE,
  REFUNDED_GUEST,
} from "~/src/modules/order/__test__/fixtures/order-buyers"
import { POLAR_AMOUNTS } from "~/src/modules/order/__test__/fixtures/polar-amounts"
import { order } from "~/src/modules/order/order.schema"
import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"
import { user } from "~/src/modules/user/user.schema"

import { polarOrderDiscount } from "~/src/lib/testing/lib/polar"
import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"
import { createPolarDispute, createPolarOrder, revokePolarScope } from "~/src/lib/testing/mocks/polar"
import { polarInvoiceUrl } from "~/src/lib/testing/mocks/polar-invoices"
import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"

const dashboardUrl = (orderId: string): string =>
  `https://${POLAR_DASHBOARD_HOSTS[polarServerOf(env.POLAR_SERVER)]}/dashboard/${POLAR.ORGANIZATION_SLUG}/sales/${orderId}`

beforeEach(async () => {
  await db.delete(order)
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values(ORDER_USERS)
  await db.insert(order).values(ORDERS)
  signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })
})

describe("getOrder", () => {
  it("joins the saved copy with Polar's live order, its discount, billing address and invoice", async () => {
    createPolarOrder({
      externalCustomerId: BUYER_ID,
      overrides: {
        billing_address: { country: "DE" },
        billing_name: "Ada GmbH",
        discount: polarOrderDiscount({ basisPoints: 2000, code: "LAUNCH", name: "Launch week", organizationId: env.POLAR_ORGANIZATION_ID }),
        discount_amount: 4975,
        id: PAID_CORE.id,
        is_invoice_generated: true,
        net_amount: 19_900,
        refundable_amount: 18_900,
        refunded_amount: 1000,
        refunded_tax_amount: 160,
        subtotal_amount: 24_875,
        tax_amount: 3781,
        total_amount: 23_681,
      },
      productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE],
    })

    const { order: copy, polarUrl } = await executeQuery(getOrderQuery({ orderId: PAID_CORE.id }))
    const { polar } = await executeQuery(orderPolarQuery({ orderId: PAID_CORE.id }))

    expect(copy).toStrictEqual({
      billingCountry: "DE",
      changedAt: PAID_CORE.changedAt,
      customerId: PAID_CORE.customerId,
      description: "Core",
      discount: {
        amount: { amount: 49.75, currency: DEFAULT_CURRENCY.CODE },
        code: LAUNCH_DISCOUNT.code,
        id: LAUNCH_DISCOUNT.id,
        name: LAUNCH_DISCOUNT.name,
      },
      id: PAID_CORE.id,
      invoiceNumber: PAID_CORE.invoiceNumber,
      placedAt: PAID_CORE.placedAt,
      productId: PAID_CORE.productId,
      refunded: { amount: 0, currency: DEFAULT_CURRENCY.CODE },
      status: POLAR.ORDER_STATUS.PAID,
      subscriptionId: null,
      termsCopied: true,
      total: { amount: 199, currency: DEFAULT_CURRENCY.CODE },
      user: { email: "ada@example.test", id: BUYER_ID, name: "Ada Buyer" },
    })
    expect(polarUrl).toBe(dashboardUrl(PAID_CORE.id))
    expect(polar).toStrictEqual({
      amounts: POLAR_AMOUNTS,
      billingCountry: "DE",
      billingName: "Ada GmbH",
      customerEmail: `${BUYER_ID}@example.test`,
      customerName: null,
      discountCode: "LAUNCH",
      discountName: "Launch week",
      invoiceUrl: polarInvoiceUrl(PAID_CORE.id),
      orderStatus: POLAR.ORDER_STATUS.PAID,
      outcome: READ_OUTCOME.READY,
      refundable: { amount: 189, currency: DEFAULT_CURRENCY.CODE },
    })
  })

  it("shows what was refunded with its tax, like the total beside it", async () => {
    const refunded = orderRow(TAXED_ORDER.REFUNDED)
    await db.insert(order).values(refunded)

    const { order: copy } = await executeQuery(getOrderQuery({ orderId: refunded.id }))

    expect(copy.refunded).toStrictEqual(copy.total)
  })

  it("reads an order without a discount, billing address or invoice", async () => {
    createPolarOrder({ externalCustomerId: BUYER_ID, overrides: { id: PAID_CORE.id }, productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE] })

    const { polar } = await executeQuery(orderPolarQuery({ orderId: PAID_CORE.id }))

    expect(polar).toMatchObject({ billingCountry: undefined, discountCode: undefined, discountName: undefined, invoiceUrl: undefined })
  })

  it("falls back to the saved copy alone when Polar cannot answer, logs why, and keeps a guest order without an account", async () => {
    const logged = vi.spyOn(console, "error").mockReturnValue()
    const { order: copy } = await executeQuery(getOrderQuery({ orderId: REFUNDED_GUEST.id }))
    const { polar } = await executeQuery(orderPolarQuery({ orderId: REFUNDED_GUEST.id }))

    expect(copy.user).toBeNull()
    expect(copy.refunded).toStrictEqual({ amount: 499, currency: DEFAULT_CURRENCY.CODE })
    expect(copy.discount).toStrictEqual({
      amount: { amount: 100, currency: DEFAULT_CURRENCY.CODE },
      code: null,
      id: PARTNER_DISCOUNT.id,
      name: PARTNER_DISCOUNT.name,
    })
    expect(polar).toStrictEqual({ outcome: READ_OUTCOME.UNAVAILABLE })
    expect(logged).toHaveBeenCalledWith({ event: LOG_EVENT.ORDER.POLAR, orderId: REFUNDED_GUEST.id }, expect.any(Error))
  })

  it("says when the copy does not hold the discount and billing country yet", async () => {
    const { order: copy } = await executeQuery(getOrderQuery({ orderId: PENDING_CORE.id }))

    expect(copy).toMatchObject({ billingCountry: undefined, discount: undefined, termsCopied: false })
  })

  it("answers not found for an order the copy does not have", async () => {
    await expect(executeQuery(getOrderQuery({ orderId: "ord_missing" }))).rejects.toSatisfy(isNotFound)
  })

  it("rejects a caller without the permission to read orders", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: BUYER_ID, role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(getOrderQuery({ orderId: PAID_CORE.id }))).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
    await expect(executeQuery(orderPolarQuery({ orderId: PAID_CORE.id }))).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })
})

describe("get-order-polar disputes", () => {
  it("lists the order's payment disputes from Polar, newest first, with the amount and tax disputed", async () => {
    createPolarOrder({
      externalCustomerId: BUYER_ID,
      overrides: { id: PAID_CORE.id, net_amount: 19_900 },
      productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE],
    })
    const lost = createPolarDispute({
      fields: {
        created_at: "2026-11-02T10:00:00.000Z",
        reason: "product_not_received",
        tax_amount: 3781,
      },
      orderId: PAID_CORE.id,
      status: POLAR.DISPUTE.STATUS.LOST,
    })
    const open = createPolarDispute({
      fields: {
        created_at: "2026-11-20T10:00:00.000Z",
        evidence_due_by: "2026-11-27T10:00:00.000Z",
        reason: null,
      },
      orderId: PAID_CORE.id,
      status: POLAR.DISPUTE.STATUS.NEEDS_RESPONSE,
    })

    const { disputes } = await executeQuery(orderPolarQuery({ orderId: PAID_CORE.id }))

    expect(disputes).toStrictEqual({
      disputes: [
        {
          amount: { amount: 199, currency: DEFAULT_CURRENCY.CODE },
          evidenceDueBy: "2026-11-27T10:00:00.000Z",
          id: open.id,
          openedAt: new Date("2026-11-20T10:00:00.000Z"),
          reason: null,
          status: POLAR.DISPUTE.STATUS.NEEDS_RESPONSE,
        },
        {
          amount: { amount: 236.81, currency: DEFAULT_CURRENCY.CODE },
          evidenceDueBy: null,
          id: lost.id,
          openedAt: new Date("2026-11-02T10:00:00.000Z"),
          reason: "product_not_received",
          status: POLAR.DISPUTE.STATUS.LOST,
        },
      ],
      outcome: READ_OUTCOME.READY,
    })
  })

  it("shows the order and its live payment without the disputes while the token lacks the disputes:read scope", async () => {
    createPolarOrder({ externalCustomerId: BUYER_ID, overrides: { id: PAID_CORE.id }, productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE] })
    revokePolarScope(POLAR.SCOPE.DISPUTES)
    const logged = vi.spyOn(console, "error").mockReturnValue()

    const { disputes, polar } = await executeQuery(orderPolarQuery({ orderId: PAID_CORE.id }))

    expect(disputes).toStrictEqual({ outcome: READ_OUTCOME.UNAVAILABLE })
    expect(polar).toMatchObject({ outcome: READ_OUTCOME.READY })
    expect(logged).toHaveBeenCalledWith({ event: LOG_EVENT.ORDER.DISPUTES, orderId: PAID_CORE.id }, expect.any(Error))
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR.SCOPE.DISPUTES} scope`)])
  })
})
