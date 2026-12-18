import type { models } from "@polar-sh/sdk/2026-10"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import type { PolarProduct } from "~/src/platform/testing/lib/polar"
import { executeMutation, executeQuery } from "~/src/platform/testing/lib/query"
import { createPolarOrder, polarOrderOf, seedPolarCatalogue } from "~/src/platform/testing/mocks/polar"
import { polarInvoiceUrl } from "~/src/platform/testing/mocks/polar-invoices"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { BUYER_ID, ORDERS, ORDER_USERS, PAID_CORE, PENDING_CORE } from "~/src/modules/order/__test__/fixtures/order-buyers"
import { ORDER_INVOICE_STATUS } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import { currentOrderInvoiceQuery } from "~/src/modules/order/use-cases/get-current-order-invoice"
import { requestCurrentOrderInvoiceMutation } from "~/src/modules/order/use-cases/request-current-order-invoice"
import { user } from "~/src/modules/user/user.schema"

const STARTER_KIT: PolarProduct = {
  id: "00000000-0000-4000-8000-0000000000a1",
  name: "Starter kit",
  price: { amount: 4900, currency: DEFAULT_CURRENCY_CODE },
  recurringInterval: null,
}

const BILLING_DETAILS = {
  billing_address: { city: null, country: "DE", line1: null, line2: null, postal_code: null, state: null },
  billing_name: "Test Buyer GmbH",
} satisfies Partial<models.Order>

const signInAs = (userId: string): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ userId }))
}

const placeInPolar = (overrides: Partial<models.Order>): void => {
  createPolarOrder({ externalCustomerId: BUYER_ID, overrides: { id: PAID_CORE.id, ...overrides }, productId: STARTER_KIT.id })
}

const requestInvoice = (orderId: string) => executeMutation({ options: requestCurrentOrderInvoiceMutation, variables: { orderId } })

beforeEach(async () => {
  seedPolarCatalogue({ licenseKeyBenefits: [], products: [STARTER_KIT] })
  await db.delete(order)
  await db.delete(user)
  await db.insert(user).values(ORDER_USERS)
  await db.insert(order).values(ORDERS)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("request-current-order-invoice", () => {
  it("hands the buyer the invoice Polar has already issued, without generating it again", async () => {
    signInAs(BUYER_ID)
    placeInPolar({ ...BILLING_DETAILS, is_invoice_generated: true })
    const fetchSpy = vi.spyOn(globalThis, "fetch")

    await expect(requestInvoice(PAID_CORE.id)).resolves.toStrictEqual({
      status: ORDER_INVOICE_STATUS.ISSUED,
      url: polarInvoiceUrl(PAID_CORE.id),
    })
    expect(fetchSpy.mock.calls.some(([request]) => request instanceof Request && request.method === "POST")).toBe(false)
  })

  it("asks Polar to generate the invoice of a paid order with billing details, which the buyer then opens", async () => {
    signInAs(BUYER_ID)
    placeInPolar({ ...BILLING_DETAILS, is_invoice_generated: false })

    await expect(requestInvoice(PAID_CORE.id)).resolves.toStrictEqual({ status: ORDER_INVOICE_STATUS.GENERATING })
    expect(polarOrderOf(PAID_CORE.id).is_invoice_generated).toBe(true)
    await expect(executeQuery(currentOrderInvoiceQuery({ orderId: PAID_CORE.id }))).resolves.toStrictEqual({
      status: ORDER_INVOICE_STATUS.ISSUED,
      url: polarInvoiceUrl(PAID_CORE.id),
    })
  })

  it("says Polar needs a billing name and address when the order has none", async () => {
    signInAs(BUYER_ID)
    placeInPolar({ is_invoice_generated: false })

    await expect(requestInvoice(PAID_CORE.id)).resolves.toStrictEqual({ status: ORDER_INVOICE_STATUS.MISSING_DETAILS })
    expect(polarOrderOf(PAID_CORE.id).is_invoice_generated).toBe(false)
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining("has no billing name or address")])
  })

  it("fails when Polar refuses the invoice for another reason", async () => {
    signInAs(BUYER_ID)
    vi.spyOn(console, "error").mockImplementation(() => {})
    placeInPolar({ ...BILLING_DETAILS, is_invoice_generated: false, status: POLAR_ORDER_STATUS.PENDING })

    await expect(requestInvoice(PAID_CORE.id)).rejects.toMatchObject({ code: ERROR_CODES.INTERNAL_ERROR })
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`is ${POLAR_ORDER_STATUS.PENDING}`)])
  })

  it("answers not found for another account's order, without asking Polar", async () => {
    signInAs(BUYER_ID)
    const fetchSpy = vi.spyOn(globalThis, "fetch")

    await expect(requestInvoice(PENDING_CORE.id)).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it("refuses a visitor who is not signed in", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null)

    await expect(requestInvoice(PAID_CORE.id)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
