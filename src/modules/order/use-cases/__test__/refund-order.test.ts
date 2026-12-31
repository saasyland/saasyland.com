import { PolarClientError } from "@polar-sh/sdk"
import { getRequest } from "@tanstack/react-start/server"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import type { Testing } from "~/src/modules/_core/types/testing"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { ORDER } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { refundOrderMutation } from "~/src/modules/order/use-cases/refund-order"
import { withinRateLimit } from "~/src/modules/rate-limit/rate-limit.server"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"
import { createPolarOrder, polarOrderOf, revokePolarScope, seedPolarCatalogue } from "~/src/lib/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"

const ADMIN_ID = "01900000-0000-7000-8000-000000000081"
const BUYER_ID = "01900000-0000-7000-8000-000000000082"
const MISSING_ORDER_ID = "00000000-0000-4000-8000-0000000000ef"

const KIT: Testing["polarProduct"] = {
  id: "00000000-0000-4000-8000-0000000000e1",
  name: "Refund kit",
  price: { amount: 4900, currency: POLAR.PRICE.CURRENCY },
  recurringInterval: null,
}

const placedOrder = (): string => createPolarOrder({ externalCustomerId: BUYER_ID, productId: KIT.id }).id

const refund = ({
  orderId,
  overrides = {},
}: {
  readonly orderId: Order["select"]["id"]
  readonly overrides?: Partial<Order["refundOrder"]>
}) =>
  executeMutation({
    options: refundOrderMutation,
    variables: {
      amount: 49,
      idempotencyKey: crypto.randomUUID(),
      orderId,
      reason: POLAR.REFUND.REASON.CUSTOMER_REQUEST,
      ...overrides,
    },
  })

const refundsOf = async (orderId: string) => {
  const { items } = await polar.refunds.list({ order_id: orderId })

  return items
}

const auditEntries = () =>
  db.select({ action: auditLog.action, actorId: auditLog.actorId, country: auditLog.country, targetId: auditLog.targetId }).from(auditLog)

beforeEach(async () => {
  await db.delete(auditLog)
  seedPolarCatalogue({ licenseKeyBenefits: [], products: [KIT] })
  signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })
})

describe("refundOrder", () => {
  it("refunds the whole order in Polar with its reason and note", async () => {
    const orderId = placedOrder()

    const refunded = await refund({ orderId, overrides: { comment: " Asked by email " } })

    expect(refunded.amount).toStrictEqual({ amount: 49, currency: DEFAULT_CURRENCY.CODE })
    expect(refunded.status).toBe(POLAR.REFUND.STATUS.SUCCEEDED)
    expect(polarOrderOf(orderId)).toMatchObject({ refundable_amount: 0, refunded_amount: 4900, status: POLAR.ORDER_STATUS.REFUNDED })
  })

  it("records in the audit log which admin refunded which order, from which country", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/", { headers: { [HTTP.HEADER.COUNTRY]: "PL" } }))
    const orderId = placedOrder()

    await refund({ orderId })

    await expect(auditEntries()).resolves.toStrictEqual([
      { action: AUDIT_LOG.ACTION.REFUND, actorId: ADMIN_ID, country: "PL", targetId: orderId },
    ])
  })

  it("refunds part of an order and leaves the rest refundable", async () => {
    const orderId = placedOrder()

    await refund({ orderId, overrides: { amount: 20, reason: POLAR.REFUND.REASON.SATISFACTION_GUARANTEE } })

    expect(polarOrderOf(orderId)).toMatchObject({
      refundable_amount: 2900,
      refunded_amount: 2000,
      status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
    })
  })

  it("refuses more than the order has left to refund, before asking Polar", async () => {
    const orderId = placedOrder()
    await refund({ orderId, overrides: { amount: 20 } })

    await expect(refund({ orderId, overrides: { amount: 30 } })).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
    expect(polarOrderOf(orderId).refunded_amount).toBe(2000)
    await expect(auditEntries()).resolves.toHaveLength(1)
  })

  it.each([
    { field: "amount", input: { amount: 0 }, message: ORDER.REFUND.VALIDATION.AMOUNT_RANGE },
    { field: "amount", input: { amount: Number.NaN }, message: ORDER.REFUND.VALIDATION.AMOUNT_RANGE },
    {
      field: "comment",
      input: { comment: "x".repeat(ORDER.REFUND.COMMENT_MAX_LENGTH + 1) },
      message: ORDER.REFUND.VALIDATION.COMMENT_TOO_LONG,
    },
  ])("refuses a refund whose $field is wrong", async ({ field, input, message }) => {
    const orderId = placedOrder()
    const terms = { amount: 10, idempotencyKey: crypto.randomUUID(), orderId, reason: POLAR.REFUND.REASON.OTHER, ...input }

    expect(orderZodSchemas.refundOrder.safeParse(terms).error?.issues.map(({ message: text, path }) => [path, text])).toStrictEqual([
      [[field], message],
    ])
    await expect(executeMutation({ options: refundOrderMutation, variables: terms })).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
  })

  it("refunds once when the same request comes again, as a retry after a lost answer does, and returns the first refund", async () => {
    const orderId = placedOrder()
    const idempotencyKey = crypto.randomUUID()

    const first = await refund({ orderId, overrides: { amount: 20, idempotencyKey } })
    const retried = await refund({ orderId, overrides: { amount: 20, idempotencyKey } })

    expect(retried).toStrictEqual(first)
    expect(polarOrderOf(orderId).refunded_amount).toBe(2000)

    const refunds = await refundsOf(orderId)

    expect(refunds.map(({ metadata }) => metadata)).toStrictEqual([{ [ORDER.REFUND.METADATA.IDEMPOTENCY_KEY]: idempotencyKey }])
  })

  it("refuses a refund while another refund of the same order is in progress, and frees the order once it ends", async () => {
    const orderId = placedOrder()
    await withinRateLimit({ key: `${ORDER.REFUND.LOCK.KIND}:${orderId}`, limit: 1, windowSeconds: ORDER.REFUND.LOCK.SECONDS })

    await expect(refund({ orderId, overrides: { amount: 20 } })).rejects.toThrow(ERROR_CODES.CONFLICT.code)
    expect(polarOrderOf(orderId).refunded_amount).toBe(0)

    await refund({ orderId: placedOrder(), overrides: { amount: 20 } })
    const other = placedOrder()
    await refund({ orderId: other, overrides: { amount: 10 } })
    await refund({ orderId: other, overrides: { amount: 10 } })

    expect(polarOrderOf(other).refunded_amount).toBe(2000)
  })

  it("frees the order when the refund fails, so the next attempt is not refused as in progress", async () => {
    await expect(refund({ orderId: MISSING_ORDER_ID })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    await expect(refund({ orderId: MISSING_ORDER_ID })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })

  it("says Polar refused the refund when Polar answers that it cannot be made", async () => {
    const orderId = placedOrder()
    const consoleError = vi.spyOn(console, "error").mockReturnValue()
    vi.spyOn(polar.refunds, "create").mockRejectedValue(
      new PolarClientError(HTTP.STATUS.UNPROCESSABLE_CONTENT, { detail: "Refund amount exceeds" }),
    )

    await expect(refund({ orderId, overrides: { amount: 20 } })).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
    expect(consoleError).toHaveBeenCalledWith({ event: LOG_EVENT.ORDER.REFUND, orderId }, expect.any(PolarClientError))
  })

  it.each([
    { error: new PolarClientError(HTTP.STATUS.FORBIDDEN, { detail: "Forbidden" }), when: "Polar forbids the request" },
    { error: new TypeError("fetch failed"), when: "Polar cannot be reached" },
  ])("passes on any other failure to create the refund when $when", async ({ error }) => {
    const orderId = placedOrder()
    vi.spyOn(console, "error").mockReturnValue()
    vi.spyOn(polar.refunds, "create").mockRejectedValue(error)

    await expect(refund({ orderId, overrides: { amount: 20 } })).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR.code)
  })

  it("says an order Polar does not have is not found", async () => {
    await expect(refund({ orderId: MISSING_ORDER_ID })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })

  it.each([POLAR.SCOPE.ORDERS, POLAR.SCOPE.REFUNDS_WRITE])("passes on Polar's refusal when the token lacks %s", async (scope) => {
    const orderId = placedOrder()
    revokePolarScope(scope)

    await expect(refund({ orderId })).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR.code)
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${scope} scope`)])
  })

  it("refuses a caller who may not refund orders", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: BUYER_ID, role: AUTH.ROLE.CUSTOMER }))

    await expect(refund({ orderId: placedOrder() })).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("the request to Polar", () => {
  it.each([
    { name: "with the note the admin wrote", note: { comment: "Asked by email" } },
    { name: "without a note when the admin wrote none", note: {} },
  ])("asks Polar for the refund $name", async ({ note }) => {
    const create = vi.spyOn(polar.refunds, "create")
    const orderId = placedOrder()
    const idempotencyKey = crypto.randomUUID()

    await refund({ orderId, overrides: { ...note, idempotencyKey } })

    expect(create.mock.calls.map(([request]) => request)).toStrictEqual([
      {
        ...note,
        amount: 4900,
        metadata: { [ORDER.REFUND.METADATA.IDEMPOTENCY_KEY]: idempotencyKey },
        order_id: orderId,
        reason: POLAR.REFUND.REASON.CUSTOMER_REQUEST,
      },
    ])
  })
})
