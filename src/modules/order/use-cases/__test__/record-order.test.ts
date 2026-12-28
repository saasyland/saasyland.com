import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { eq } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import type { Testing } from "~/src/modules/_core/types/testing"
import { order } from "~/src/modules/order/order.schema"
import { recordOrder } from "~/src/modules/order/use-cases/record-order"
import { user } from "~/src/modules/user/user.schema"

import { polarCustomer, polarOrder, polarOrderDiscount } from "~/src/lib/testing/lib/polar"

const PRODUCT = {
  id: "product-recorded",
  name: "Recorded product",
  price: { amount: 4900, currency: DEFAULT_CURRENCY.CODE },
  recurringInterval: null,
} as const satisfies Testing["polarProduct"]

const DISCOUNT = { basisPoints: 1000, code: "RECORDED10", name: "Recorded discount" } as const

const INCLUDED_TAX = { discount: 490, net: 3586, refunded: 1793, refundedTax: 412, tax: 824 } as const

const CHECKOUT_ID = "8f1c2d3e-4b5a-4c6d-9e7f-0a1b2c3d4e5f"

const PLACED_AT = "2026-11-16T10:00:00.000Z"
const PAID_AT = "2026-11-16T10:00:05.000Z"
const REFUNDED_AT = "2026-11-17T09:00:00.000Z"

const createAccount = async (): Promise<string> => {
  const id = crypto.randomUUID()
  await db.insert(user).values({ email: `${id}@example.test`, id, name: "Buyer" })

  return id
}

const placedOrder = (externalId: string | null): models.Order => {
  const placed = polarOrder({
    checkoutId: null,
    customer: { ...polarCustomer({ externalId: "buyer", organizationId: env.POLAR_ORGANIZATION_ID }), external_id: externalId },
    metadata: {},
    product: PRODUCT,
    status: POLAR.ORDER_STATUS.PENDING,
  })

  return { ...placed, created_at: PLACED_AT }
}

const paid = (placed: models.Order): models.Order => ({ ...placed, modified_at: PAID_AT, status: POLAR.ORDER_STATUS.PAID })

const refunded = (placed: models.Order): models.Order => ({
  ...placed,
  modified_at: REFUNDED_AT,
  refundable_amount: 0,
  refunded_amount: placed.total_amount,
  status: POLAR.ORDER_STATUS.REFUNDED,
})

const storedOrder = async (id: string) => {
  const [row] = await db.select().from(order).where(eq(order.id, id))

  return row
}

describe("recording a Polar order", () => {
  it("copies a new order under Polar's ID with Polar's fields, linked to the buyer's account, at the version of its creation", async () => {
    const buyer = await createAccount()
    const placed = {
      ...placedOrder(buyer),
      checkout_id: CHECKOUT_ID,
      invoice_number: "SAASY-0001",
      subscription_id: "subscription-recorded",
    }

    await recordOrder(placed)

    const stored = await storedOrder(placed.id)

    expect(stored).toStrictEqual({
      billingCountry: null,
      changedAt: new Date(PLACED_AT),
      checkoutId: CHECKOUT_ID,
      createdAt: stored?.createdAt,
      currency: DEFAULT_CURRENCY.CODE.toLowerCase(),
      customerId: placed.customer_id,
      description: PRODUCT.name,
      discountAmount: 0,
      discountCode: null,
      discountId: null,
      discountName: null,
      id: placed.id,
      invoiceNumber: "SAASY-0001",
      netAmount: PRODUCT.price.amount,
      placedAt: new Date(PLACED_AT),
      productId: PRODUCT.id,
      refundedAmount: 0,
      refundedTaxAmount: 0,
      status: POLAR.ORDER_STATUS.PENDING,
      subscriptionId: "subscription-recorded",
      subtotalAmount: PRODUCT.price.amount,
      totalAmount: PRODUCT.price.amount,
      updatedAt: stored?.updatedAt,
      userId: buyer,
    })
  })

  it("copies the discount and billing country Polar applied to the order", async () => {
    const discount = polarOrderDiscount({ ...DISCOUNT, organizationId: env.POLAR_ORGANIZATION_ID })
    const placed: models.Order = {
      ...placedOrder(await createAccount()),
      billing_address: { country: "PL" },
      discount,
      discount_amount: 490,
      discount_id: discount.id,
    }

    await recordOrder(placed)

    await expect(storedOrder(placed.id)).resolves.toMatchObject({
      billingCountry: "PL",
      discountAmount: 490,
      discountCode: DISCOUNT.code,
      discountId: discount.id,
      discountName: DISCOUNT.name,
    })
  })

  it("keeps a discount without a code, and the copied terms when a later version omits the address", async () => {
    const discount = polarOrderDiscount({ ...DISCOUNT, code: null, organizationId: env.POLAR_ORGANIZATION_ID })
    const placed: models.Order = {
      ...placedOrder(await createAccount()),
      billing_address: { country: "PL" },
      discount,
      discount_id: discount.id,
    }

    await recordOrder(placed)
    await recordOrder({ ...paid(placed), billing_address: null })

    await expect(storedOrder(placed.id)).resolves.toMatchObject({
      billingCountry: "PL",
      discountCode: null,
      discountName: DISCOUNT.name,
      status: POLAR.ORDER_STATUS.PAID,
    })
  })

  it("applies each newer version of the order, such as its payment and then its refund", async () => {
    const placed = placedOrder(await createAccount())

    await recordOrder(placed)
    await recordOrder(paid(placed))

    await expect(storedOrder(placed.id)).resolves.toMatchObject({ changedAt: new Date(PAID_AT), status: POLAR.ORDER_STATUS.PAID })

    await recordOrder(refunded(placed))

    await expect(storedOrder(placed.id)).resolves.toMatchObject({
      changedAt: new Date(REFUNDED_AT),
      placedAt: new Date(PLACED_AT),
      refundedAmount: placed.total_amount,
      status: POLAR.ORDER_STATUS.REFUNDED,
    })
  })

  it("ignores older versions that arrive after a newer one", async () => {
    const placed = placedOrder(await createAccount())
    await recordOrder(refunded(placed))
    const recorded = await storedOrder(placed.id)

    await recordOrder(paid(placed))
    await recordOrder(placed)

    await expect(storedOrder(placed.id)).resolves.toStrictEqual(recorded)
  })

  it("writes the same version again with identical values when Polar delivers it twice", async () => {
    const paidOrder = paid(placedOrder(await createAccount()))
    await recordOrder(paidOrder)
    const recorded = await storedOrder(paidOrder.id)

    await recordOrder(paidOrder)

    const rewritten = await storedOrder(paidOrder.id)

    expect(rewritten).toStrictEqual({ ...recorded, updatedAt: rewritten?.updatedAt })
  })

  it("keeps the state written last when two states carry the same version", async () => {
    const placed = placedOrder(await createAccount())

    await recordOrder(paid(placed))
    await recordOrder({ ...paid(placed), status: POLAR.ORDER_STATUS.VOID })

    await expect(storedOrder(placed.id)).resolves.toMatchObject({ changedAt: new Date(PAID_AT), status: POLAR.ORDER_STATUS.VOID })
  })
})

describe("the amounts of a recorded order", () => {
  it("copies the subtotal, net amount and refunded tax of a price that includes tax, as each refund changes them", async () => {
    const placed: models.Order = {
      ...placedOrder(await createAccount()),
      discount_amount: INCLUDED_TAX.discount,
      net_amount: INCLUDED_TAX.net,
      subtotal_amount: PRODUCT.price.amount,
      tax_amount: INCLUDED_TAX.tax,
    }

    await recordOrder(placed)
    await recordOrder({
      ...placed,
      modified_at: REFUNDED_AT,
      refunded_amount: INCLUDED_TAX.refunded,
      refunded_tax_amount: INCLUDED_TAX.refundedTax,
      status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
    })

    await expect(storedOrder(placed.id)).resolves.toMatchObject({
      discountAmount: INCLUDED_TAX.discount,
      netAmount: INCLUDED_TAX.net,
      refundedAmount: INCLUDED_TAX.refunded,
      refundedTaxAmount: INCLUDED_TAX.refundedTax,
      subtotalAmount: PRODUCT.price.amount,
    })
  })
})

describe("the account of a recorded order", () => {
  it.each([
    ["names no account", crypto.randomUUID()],
    ["is missing", null],
  ])("stays empty when the customer's external ID %s", async (_case, externalId) => {
    const placed = placedOrder(externalId)

    await recordOrder(placed)

    await expect(storedOrder(placed.id)).resolves.toMatchObject({ id: placed.id, userId: null })
  })

  it("stays empty when the account was deleted before the order arrived", async () => {
    const deleted = await createAccount()
    await db.delete(user).where(eq(user.id, deleted))
    const placed = placedOrder(deleted)

    await recordOrder(placed)

    await expect(storedOrder(placed.id)).resolves.toMatchObject({ id: placed.id, userId: null })
  })

  it("empties when the account is deleted and stays empty for later versions of the order", async () => {
    const buyer = await createAccount()
    const placed = placedOrder(buyer)
    await recordOrder(placed)

    await db.delete(user).where(eq(user.id, buyer))

    await expect(storedOrder(placed.id)).resolves.toMatchObject({ userId: null })

    await recordOrder(paid(placed))

    await expect(storedOrder(placed.id)).resolves.toMatchObject({ status: POLAR.ORDER_STATUS.PAID, userId: null })
  })
})
