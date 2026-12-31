import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import type { Testing } from "~/src/modules/_core/types/testing"
import {
  ADMIN_ID,
  BUYER_ID,
  ORDERS,
  ORDER_USERS,
  PAID_CORE,
  PENDING_CORE,
  REFUNDED_GUEST,
} from "~/src/modules/order/__test__/fixtures/order-buyers"
import { ORDER } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { currentOrderInvoiceQuery } from "~/src/modules/order/use-cases/get-current-order-invoice"
import { user } from "~/src/modules/user/user.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"
import { createPolarOrder, seedPolarCatalogue } from "~/src/lib/testing/mocks/polar"
import { polarInvoiceUrl } from "~/src/lib/testing/mocks/polar-invoices"

const STARTER_KIT: Testing["polarProduct"] = {
  id: "00000000-0000-4000-8000-0000000000a1",
  name: "Starter kit",
  price: { amount: 4900, currency: DEFAULT_CURRENCY.CODE },
  recurringInterval: null,
}

const placeInPolar = ({
  isInvoiceGenerated,
  orderId,
}: {
  readonly isInvoiceGenerated: boolean
  readonly orderId: Order["select"]["id"]
}): void => {
  createPolarOrder({
    externalCustomerId: BUYER_ID,
    overrides: { id: orderId, is_invoice_generated: isInvoiceGenerated },
    productId: STARTER_KIT.id,
  })
}

beforeEach(async () => {
  seedPolarCatalogue({ licenseKeyBenefits: [], products: [STARTER_KIT] })
  await db.delete(order)
  await db.delete(user)
  await db.insert(user).values(ORDER_USERS)
  await db.insert(order).values(ORDERS)
})

describe("getCurrentOrderInvoice", () => {
  it("hands the buyer the invoice Polar has issued for their own order", async () => {
    signInAs({ id: BUYER_ID })
    placeInPolar({ isInvoiceGenerated: true, orderId: PAID_CORE.id })

    await expect(executeQuery(currentOrderInvoiceQuery({ orderId: PAID_CORE.id }))).resolves.toStrictEqual({
      status: ORDER.INVOICE.STATUS.ISSUED,
      url: polarInvoiceUrl(PAID_CORE.id),
    })
  })

  it("says so while Polar has not issued the invoice yet", async () => {
    signInAs({ id: BUYER_ID })
    placeInPolar({ isInvoiceGenerated: false, orderId: PAID_CORE.id })

    await expect(executeQuery(currentOrderInvoiceQuery({ orderId: PAID_CORE.id }))).resolves.toStrictEqual({
      status: ORDER.INVOICE.STATUS.PENDING,
    })
  })

  it.each([
    ["another account's order", PENDING_CORE.id],
    ["an order of a customer without an account", REFUNDED_GUEST.id],
    ["an order the copies do not hold", "ord_unknown"],
  ])("answers not found for %s, without asking Polar", async (_case, orderId) => {
    signInAs({ id: BUYER_ID })
    const fetchSpy = vi.spyOn(globalThis, "fetch")

    await expect(executeQuery(currentOrderInvoiceQuery({ orderId }))).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND.code })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("does not open a customer's invoice to an administrator, who reads orders in the admin console", async () => {
    signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(currentOrderInvoiceQuery({ orderId: PAID_CORE.id }))).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND.code,
    })
  })

  it("refuses a visitor who is not signed in", async () => {
    signOut()

    await expect(executeQuery(currentOrderInvoiceQuery({ orderId: PAID_CORE.id }))).rejects.toMatchObject({
      code: ERROR_CODES.UNAUTHORIZED.code,
    })
  })

  it("refuses an empty order ID", () => {
    expect(orderZodSchemas.orderIdInput.safeParse({ orderId: "" }).success).toBe(false)
  })
})
