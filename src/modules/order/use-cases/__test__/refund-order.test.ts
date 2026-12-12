import { getRequest } from "@tanstack/react-start/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import type { PolarProduct } from "~/src/platform/testing/lib/polar"
import { executeMutation } from "~/src/platform/testing/lib/query"
import { createPolarOrder, polarOrderOf, revokePolarScope, seedPolarCatalogue } from "~/src/platform/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_ORDER_STATUS, POLAR_REFUND_REASON, POLAR_REFUND_STATUS, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { ORDER_REFUND_COMMENT_MAX_LENGTH, ORDER_REFUND_VALIDATION } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { refundOrderMutation } from "~/src/modules/order/use-cases/refund-order"

const ADMIN_ID = "01900000-0000-7000-8000-000000000081"
const BUYER_ID = "01900000-0000-7000-8000-000000000082"
const MISSING_ORDER_ID = "00000000-0000-4000-8000-0000000000ef"

const KIT: PolarProduct = {
  id: "00000000-0000-4000-8000-0000000000e1",
  name: "Refund kit",
  price: { amount: 4900, currency: "usd" },
  recurringInterval: null,
}

const placedOrder = (): string => createPolarOrder({ externalCustomerId: BUYER_ID, productId: KIT.id }).id

const refund = (orderId: string, overrides: Partial<Order["refundOrder"]> = {}) =>
  executeMutation(refundOrderMutation, { amount: 49, orderId, reason: POLAR_REFUND_REASON.CUSTOMER_REQUEST, ...overrides })

const auditEntries = () =>
  db.select({ action: auditLog.action, actorId: auditLog.actorId, country: auditLog.country, targetId: auditLog.targetId }).from(auditLog)

beforeEach(async () => {
  await db.delete(auditLog)
  seedPolarCatalogue({ licenseKeyBenefits: [], products: [KIT] })
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN, userId: ADMIN_ID }))
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("refund-order", () => {
  it("refunds the whole order in Polar with its reason and note", async () => {
    const orderId = placedOrder()

    const refunded = await refund(orderId, { comment: " Asked by email " })

    expect(refunded.amount).toStrictEqual({ amount: 49, currency: "USD" })
    expect(refunded.status).toBe(POLAR_REFUND_STATUS.SUCCEEDED)
    expect(polarOrderOf(orderId)).toMatchObject({ refundable_amount: 0, refunded_amount: 4900, status: POLAR_ORDER_STATUS.REFUNDED })
  })

  it("records in the audit log which admin refunded which order, from which country", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/", { headers: { [COUNTRY_HEADER]: "PL" } }))
    const orderId = placedOrder()

    await refund(orderId)

    expect(await auditEntries()).toStrictEqual([{ action: AUDIT_LOG_ACTION.REFUND, actorId: ADMIN_ID, country: "PL", targetId: orderId }])
  })

  it("refunds part of an order and leaves the rest refundable", async () => {
    const orderId = placedOrder()

    await refund(orderId, { amount: 20, reason: POLAR_REFUND_REASON.SATISFACTION_GUARANTEE })

    expect(polarOrderOf(orderId)).toMatchObject({
      refundable_amount: 2900,
      refunded_amount: 2000,
      status: POLAR_ORDER_STATUS.PARTIALLY_REFUNDED,
    })
  })

  it("refuses more than the order has left to refund, before asking Polar", async () => {
    const orderId = placedOrder()
    await refund(orderId, { amount: 20 })

    await expect(refund(orderId, { amount: 30 })).rejects.toThrow(ERROR_CODES.VALIDATION)
    expect(polarOrderOf(orderId).refunded_amount).toBe(2000)
    expect(await auditEntries()).toHaveLength(1)
  })

  it.each([
    { field: "amount", input: { amount: 0 }, message: ORDER_REFUND_VALIDATION.AMOUNT_RANGE },
    { field: "amount", input: { amount: Number.NaN }, message: ORDER_REFUND_VALIDATION.AMOUNT_RANGE },
    {
      field: "comment",
      input: { comment: "x".repeat(ORDER_REFUND_COMMENT_MAX_LENGTH + 1) },
      message: ORDER_REFUND_VALIDATION.COMMENT_TOO_LONG,
    },
  ])("refuses a refund whose $field is wrong", async ({ field, input, message }) => {
    const orderId = placedOrder()
    const terms = { amount: 10, orderId, reason: POLAR_REFUND_REASON.OTHER, ...input }

    expect(orderZodSchemas.refundOrder.safeParse(terms).error?.issues.map(({ message: text, path }) => [path, text])).toStrictEqual([
      [[field], message],
    ])
    await expect(executeMutation(refundOrderMutation, terms)).rejects.toThrow(ERROR_CODES.VALIDATION)
  })

  it("says an order Polar does not have is not found", async () => {
    await expect(refund(MISSING_ORDER_ID)).rejects.toThrow(ERROR_CODES.NOT_FOUND)
  })

  it.each([POLAR_SCOPE.ORDERS, POLAR_SCOPE.REFUNDS_WRITE])("passes on Polar's refusal when the token lacks %s", async (scope) => {
    const orderId = placedOrder()
    revokePolarScope(scope)

    await expect(refund(orderId)).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR)
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${scope} scope`)])
  })

  it("refuses a caller who may not refund orders", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER, userId: BUYER_ID }))

    await expect(refund(placedOrder())).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
