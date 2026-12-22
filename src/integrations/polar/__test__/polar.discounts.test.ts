import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { type PolarDiscountRequest, polarDiscountFrom, polarOrderProduct } from "~/src/platform/testing/lib/polar"
import { executeMutation, executeQuery } from "~/src/platform/testing/lib/query"
import { revokePolarScope } from "~/src/platform/testing/mocks/polar"
import { seedPolarDiscount } from "~/src/platform/testing/mocks/polar-discounts"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import {
  POLAR_DISCOUNT_DURATION,
  POLAR_DISCOUNT_STATUS,
  POLAR_DISCOUNT_TYPE,
  POLAR_DISCOUNT_VALIDATION,
  POLAR_LOG_EVENT,
  POLAR_SCOPE,
} from "~/src/integrations/polar/polar.constants"
import {
  type PolarDiscounts,
  createPolarDiscountMutation,
  deletePolarDiscountMutation,
  polarDiscountZodSchemas,
  polarDiscountsQuery,
} from "~/src/integrations/polar/polar.discounts"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { MILLISECONDS_PER_DAY } from "~/src/modules/_core/constants/time"
import { POLAR_READ } from "~/src/modules/order/order.constants"

const ADMIN_ID = "01900000-0000-7000-8000-000000000071"
const MISSING_DISCOUNT_ID = "00000000-0000-4000-8000-0000000000fe"

const seeded = ({
  overrides,
  request,
}: {
  readonly overrides: Partial<models.DiscountPercentageOnceForeverDuration>
  readonly request: PolarDiscountRequest
}) => {
  const discount = { ...polarDiscountFrom({ body: request, organizationId: env.POLAR_ORGANIZATION_ID }), ...overrides }
  seedPolarDiscount(discount)

  return discount
}

const LAUNCH: PolarDiscounts["createDiscount"] = {
  amount: 20,
  amountType: POLAR_DISCOUNT_TYPE.PERCENTAGE,
  code: " LAUNCH20 ",
  duration: POLAR_DISCOUNT_DURATION.ONCE,
  name: " Launch week ",
}

const listed = () => executeQuery(polarDiscountsQuery)

beforeEach(() => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN, userId: ADMIN_ID }))
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("polar discount codes", () => {
  it("lists only the discounts that have a code, with their amount, duration, uses, end and status", async () => {
    const now = Date.now()
    const spring = seeded({
      overrides: {},
      request: { basis_points: 1500, code: "SPRING", duration: POLAR_DISCOUNT_DURATION.ONCE, name: "Spring" },
    })
    const summerEnds = new Date(now + 2 * MILLISECONDS_PER_DAY).toISOString()
    seeded({
      overrides: {
        products: [
          polarOrderProduct({
            organizationId: env.POLAR_ORGANIZATION_ID,
            product: {
              id: "prod_team",
              name: "Team plan",
              price: { amount: 1900, currency: "usd" },
              recurringInterval: null,
            },
          }),
        ],
        redemptions_count: 3,
      },
      request: {
        amounts: { usd: 1000 },
        code: "TEAM",
        duration: POLAR_DISCOUNT_DURATION.REPEATING,
        duration_in_months: 3,
        max_redemptions: 3,
        name: "Team",
      },
    })
    seeded({
      overrides: { ends_at: new Date(now - MILLISECONDS_PER_DAY).toISOString() },
      request: { basis_points: 1000, code: "WINTER", duration: POLAR_DISCOUNT_DURATION.FOREVER, name: "Winter" },
    })
    seeded({
      overrides: { starts_at: new Date(now + MILLISECONDS_PER_DAY).toISOString() },
      request: {
        basis_points: 500,
        code: "SUMMER",
        duration: POLAR_DISCOUNT_DURATION.ONCE,
        ends_at: summerEnds,
        name: "Summer",
      },
    })
    const automatic = seeded({
      overrides: { code: null },
      request: { basis_points: 4000, code: "UNUSED", duration: POLAR_DISCOUNT_DURATION.FOREVER, name: "Regional" },
    })

    const { discounts, read } = await listed()

    expect(read).toBe(POLAR_READ.AVAILABLE)
    expect(discounts.map(({ code }) => code)).toStrictEqual(["SPRING", "SUMMER", "TEAM", "WINTER"])
    expect(discounts.map(({ id }) => id)).not.toContain(automatic.id)

    const [springListing, summerListing, teamListing, winterListing] = discounts

    expect(springListing).toStrictEqual({
      amount: { percent: 15, type: POLAR_DISCOUNT_TYPE.PERCENTAGE },
      code: "SPRING",
      duration: POLAR_DISCOUNT_DURATION.ONCE,
      id: spring.id,
      name: "Spring",
      products: [],
      redemptions: 0,
      status: POLAR_DISCOUNT_STATUS.ACTIVE,
    })
    expect(summerListing).toMatchObject({ endsAt: summerEnds, status: POLAR_DISCOUNT_STATUS.SCHEDULED })
    expect(teamListing).toMatchObject({
      amount: { amounts: [{ amount: 10, currency: "USD" }], type: POLAR_DISCOUNT_TYPE.FIXED },
      maxRedemptions: 3,
      months: 3,
      products: ["Team plan"],
      redemptions: 3,
      status: POLAR_DISCOUNT_STATUS.USED_UP,
    })
    expect(winterListing).toMatchObject({ status: POLAR_DISCOUNT_STATUS.EXPIRED })
  })

  it("says Polar is unavailable, and logs why, when the token cannot read the discounts", async () => {
    const log = vi.spyOn(console, "error").mockReturnValue()
    revokePolarScope(POLAR_SCOPE.DISCOUNTS)

    await expect(listed()).resolves.toStrictEqual({ discounts: [], read: POLAR_READ.UNAVAILABLE })
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR_SCOPE.DISCOUNTS} scope`)])
    expect(log).toHaveBeenCalledWith({ event: POLAR_LOG_EVENT.DISCOUNTS_UNREAD }, expect.any(Error))
  })
})

describe("polar discount code changes", () => {
  it("creates a percentage code for the first payment", async () => {
    const { id } = await executeMutation({ options: createPolarDiscountMutation, variables: LAUNCH })

    await expect(listed()).resolves.toMatchObject({
      discounts: [
        {
          amount: { percent: 20, type: POLAR_DISCOUNT_TYPE.PERCENTAGE },
          code: "LAUNCH20",
          duration: POLAR_DISCOUNT_DURATION.ONCE,
          id,
          name: "Launch week",
        },
      ],
    })
  })

  it("creates a fixed amount off a number of months of payments, with a use limit and a last day", async () => {
    const endsAt = new Date(Date.now() + MILLISECONDS_PER_DAY).toISOString()

    await executeMutation({
      options: createPolarDiscountMutation,
      variables: {
        ...LAUNCH,
        amount: 12.5,
        amountType: POLAR_DISCOUNT_TYPE.FIXED,
        duration: POLAR_DISCOUNT_DURATION.REPEATING,
        endsAt,
        maxRedemptions: 50,
        months: 6,
      },
    })

    await expect(listed()).resolves.toMatchObject({
      discounts: [
        {
          amount: { amounts: [{ amount: 12.5, currency: "USD" }] },
          endsAt,
          maxRedemptions: 50,
          months: 6,
          status: POLAR_DISCOUNT_STATUS.ACTIVE,
        },
      ],
    })
  })

  it.each([
    { field: "code", input: { code: "SP" }, message: POLAR_DISCOUNT_VALIDATION.CODE_FORMAT },
    { field: "code", input: { code: "SPRING 20" }, message: POLAR_DISCOUNT_VALIDATION.CODE_FORMAT },
    { field: "name", input: { name: " " }, message: POLAR_DISCOUNT_VALIDATION.NAME_REQUIRED },
    { field: "amount", input: { amount: 0 }, message: POLAR_DISCOUNT_VALIDATION.PERCENT_RANGE },
    { field: "amount", input: { amount: 12.5 }, message: POLAR_DISCOUNT_VALIDATION.PERCENT_RANGE },
    {
      field: "amount",
      input: { amount: Number.NaN, amountType: POLAR_DISCOUNT_TYPE.FIXED },
      message: POLAR_DISCOUNT_VALIDATION.AMOUNT_TOO_LOW,
    },
    { field: "months", input: { duration: POLAR_DISCOUNT_DURATION.REPEATING }, message: POLAR_DISCOUNT_VALIDATION.COUNT_INVALID },
    { field: "maxRedemptions", input: { maxRedemptions: 0 }, message: POLAR_DISCOUNT_VALIDATION.COUNT_INVALID },
  ])("refuses a code whose $field is wrong", async ({ field, input, message }) => {
    const discount = { ...LAUNCH, ...input }

    expect(
      polarDiscountZodSchemas.createDiscount.safeParse(discount).error?.issues.map(({ path, message: text }) => [path, text]),
    ).toStrictEqual([[[field], message]])
    await expect(executeMutation({ options: createPolarDiscountMutation, variables: discount })).rejects.toThrow(ERROR_CODES.VALIDATION)
  })

  it("deletes a code", async () => {
    const { id } = await executeMutation({ options: createPolarDiscountMutation, variables: LAUNCH })

    await expect(executeMutation({ options: deletePolarDiscountMutation, variables: { discountId: id } })).resolves.toStrictEqual({ id })
    await expect(listed()).resolves.toMatchObject({ discounts: [] })
  })

  it("says a code Polar no longer has is not found, and passes on any other refusal", async () => {
    await expect(executeMutation({ options: deletePolarDiscountMutation, variables: { discountId: MISSING_DISCOUNT_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND,
    )

    revokePolarScope(POLAR_SCOPE.DISCOUNTS_WRITE)

    await expect(executeMutation({ options: deletePolarDiscountMutation, variables: { discountId: MISSING_DISCOUNT_ID } })).rejects.toThrow(
      ERROR_CODES.INTERNAL_ERROR,
    )
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR_SCOPE.DISCOUNTS_WRITE} scope`)])
  })

  it.each([
    { mutation: () => executeMutation({ options: createPolarDiscountMutation, variables: LAUNCH }) },
    { mutation: () => executeMutation({ options: deletePolarDiscountMutation, variables: { discountId: MISSING_DISCOUNT_ID } }) },
    { mutation: () => listed() },
  ])("refuses a caller without the permission", async ({ mutation }) => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER, userId: ADMIN_ID }))

    await expect(mutation()).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
