import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { createPolarDiscountMutation, deletePolarDiscountMutation, polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { polarZodSchemas } from "~/src/integrations/polar/polar.zod"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { TIME } from "~/src/modules/_core/constants/time"
import type { Testing } from "~/src/modules/_core/types/testing"

import { polarDiscountFrom, polarOrderProduct } from "~/src/lib/testing/lib/polar"
import { executeMutation, executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"
import { revokePolarScope } from "~/src/lib/testing/mocks/polar"
import { seedPolarDiscount } from "~/src/lib/testing/mocks/polar-discounts"
import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"

const ADMIN_ID = "01900000-0000-7000-8000-000000000071"
const MISSING_DISCOUNT_ID = "00000000-0000-4000-8000-0000000000fe"

const seeded = ({
  overrides,
  request,
}: {
  readonly overrides: Partial<models.DiscountPercentageOnceForeverDuration>
  readonly request: Testing["polarDiscountRequest"]
}) => {
  const discount = { ...polarDiscountFrom({ body: request, organizationId: env.POLAR_ORGANIZATION_ID }), ...overrides }
  seedPolarDiscount(discount)

  return discount
}

const LAUNCH: Polar["createDiscount"] = {
  amount: 20,
  amountType: POLAR.DISCOUNT.TYPE.PERCENTAGE,
  code: " LAUNCH20 ",
  duration: POLAR.DISCOUNT.DURATION.ONCE,
  name: " Launch week ",
}

const listed = () => executeQuery(polarDiscountsQuery)

beforeEach(() => {
  signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })
})

describe("polar discount codes", () => {
  it("lists only the discounts that have a code, with their amount, duration, uses, end and status", async () => {
    const now = Date.now()
    const spring = seeded({
      overrides: {},
      request: { basis_points: 1500, code: "SPRING", duration: POLAR.DISCOUNT.DURATION.ONCE, name: "Spring" },
    })
    const summerEnds = new Date(now + 2 * TIME.MILLISECONDS_PER_DAY).toISOString()
    seeded({
      overrides: {
        products: [
          polarOrderProduct({
            organizationId: env.POLAR_ORGANIZATION_ID,
            product: {
              id: "prod_team",
              name: "Team plan",
              price: { amount: 1900, currency: POLAR.PRICE.CURRENCY },
              recurringInterval: null,
            },
          }),
        ],
        redemptions_count: 3,
      },
      request: {
        amounts: { usd: 1000 },
        code: "TEAM",
        duration: POLAR.DISCOUNT.DURATION.REPEATING,
        duration_in_months: 3,
        max_redemptions: 3,
        name: "Team",
      },
    })
    seeded({
      overrides: { ends_at: new Date(now - TIME.MILLISECONDS_PER_DAY).toISOString() },
      request: { basis_points: 1000, code: "WINTER", duration: POLAR.DISCOUNT.DURATION.FOREVER, name: "Winter" },
    })
    seeded({
      overrides: { starts_at: new Date(now + TIME.MILLISECONDS_PER_DAY).toISOString() },
      request: {
        basis_points: 500,
        code: "SUMMER",
        duration: POLAR.DISCOUNT.DURATION.ONCE,
        ends_at: summerEnds,
        name: "Summer",
      },
    })
    const automatic = seeded({
      overrides: { code: null },
      request: { basis_points: 4000, code: "UNUSED", duration: POLAR.DISCOUNT.DURATION.FOREVER, name: "Regional" },
    })

    const { discounts, outcome } = await listed()

    expect(outcome).toBe(READ_OUTCOME.READY)
    expect(discounts.map(({ code }) => code)).toStrictEqual(["SPRING", "SUMMER", "TEAM", "WINTER"])
    expect(discounts.map(({ id }) => id)).not.toContain(automatic.id)
    expect(discounts[0]).toStrictEqual({
      amount: { percent: 15, type: POLAR.DISCOUNT.TYPE.PERCENTAGE },
      code: "SPRING",
      duration: POLAR.DISCOUNT.DURATION.ONCE,
      id: spring.id,
      name: "Spring",
      products: [],
      redemptions: 0,
      status: POLAR.DISCOUNT.STATUS.ACTIVE,
    })
    expect(discounts[1]).toMatchObject({ endsAt: summerEnds, status: POLAR.DISCOUNT.STATUS.SCHEDULED })
    expect(discounts[2]).toMatchObject({
      amount: { amounts: [{ amount: 10, currency: DEFAULT_CURRENCY.CODE }], type: POLAR.DISCOUNT.TYPE.FIXED },
      maxRedemptions: 3,
      months: 3,
      products: ["Team plan"],
      redemptions: 3,
      status: POLAR.DISCOUNT.STATUS.USED_UP,
    })
    expect(discounts[3]).toMatchObject({ status: POLAR.DISCOUNT.STATUS.EXPIRED })
  })

  it("says Polar is unavailable, and logs why, when the token cannot read the discounts", async () => {
    const log = vi.spyOn(console, "error").mockReturnValue()
    revokePolarScope(POLAR.SCOPE.DISCOUNTS)

    await expect(listed()).resolves.toStrictEqual({ discounts: [], outcome: READ_OUTCOME.UNAVAILABLE })
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR.SCOPE.DISCOUNTS} scope`)])
    expect(log).toHaveBeenCalledWith({ event: LOG_EVENT.POLAR.DISCOUNTS }, expect.any(Error))
  })
})

describe("polar discount code changes", () => {
  it("creates a percentage code for the first payment", async () => {
    const { id } = await executeMutation({ options: createPolarDiscountMutation, variables: LAUNCH })

    await expect(listed()).resolves.toMatchObject({
      discounts: [
        {
          amount: { percent: 20, type: POLAR.DISCOUNT.TYPE.PERCENTAGE },
          code: "LAUNCH20",
          duration: POLAR.DISCOUNT.DURATION.ONCE,
          id,
          name: "Launch week",
        },
      ],
    })
  })

  it("creates a fixed amount off a number of months of payments, with a use limit and a last day", async () => {
    const endsAt = new Date(Date.now() + TIME.MILLISECONDS_PER_DAY).toISOString()

    await executeMutation({
      options: createPolarDiscountMutation,
      variables: {
        ...LAUNCH,
        amount: 12.5,
        amountType: POLAR.DISCOUNT.TYPE.FIXED,
        duration: POLAR.DISCOUNT.DURATION.REPEATING,
        endsAt,
        maxRedemptions: 50,
        months: 6,
      },
    })

    await expect(listed()).resolves.toMatchObject({
      discounts: [
        {
          amount: { amounts: [{ amount: 12.5, currency: DEFAULT_CURRENCY.CODE }] },
          endsAt,
          maxRedemptions: 50,
          months: 6,
          status: POLAR.DISCOUNT.STATUS.ACTIVE,
        },
      ],
    })
  })

  it.each([
    { field: "code", input: { code: "SP" }, message: POLAR.DISCOUNT.VALIDATION.CODE_FORMAT },
    { field: "code", input: { code: "SPRING 20" }, message: POLAR.DISCOUNT.VALIDATION.CODE_FORMAT },
    { field: "name", input: { name: " " }, message: POLAR.DISCOUNT.VALIDATION.NAME_REQUIRED },
    { field: "amount", input: { amount: 0 }, message: POLAR.DISCOUNT.VALIDATION.PERCENT_RANGE },
    { field: "amount", input: { amount: 12.5 }, message: POLAR.DISCOUNT.VALIDATION.PERCENT_RANGE },
    {
      field: "amount",
      input: { amount: Number.NaN, amountType: POLAR.DISCOUNT.TYPE.FIXED },
      message: POLAR.DISCOUNT.VALIDATION.AMOUNT_TOO_LOW,
    },
    { field: "months", input: { duration: POLAR.DISCOUNT.DURATION.REPEATING }, message: POLAR.DISCOUNT.VALIDATION.COUNT_INVALID },
    { field: "maxRedemptions", input: { maxRedemptions: 0 }, message: POLAR.DISCOUNT.VALIDATION.COUNT_INVALID },
  ])("refuses a code whose $field is wrong", async ({ field, input, message }) => {
    const discount = { ...LAUNCH, ...input }

    expect(polarZodSchemas.createDiscount.safeParse(discount).error?.issues.map(({ path, message: text }) => [path, text])).toStrictEqual([
      [[field], message],
    ])
    await expect(executeMutation({ options: createPolarDiscountMutation, variables: discount })).rejects.toThrow(
      ERROR_CODES.VALIDATION_ERROR.code,
    )
  })

  it("deletes a code", async () => {
    const { id } = await executeMutation({ options: createPolarDiscountMutation, variables: LAUNCH })

    await expect(executeMutation({ options: deletePolarDiscountMutation, variables: { discountId: id } })).resolves.toStrictEqual({ id })
    await expect(listed()).resolves.toMatchObject({ discounts: [] })
  })

  it("says a code Polar no longer has is not found, and passes on any other refusal", async () => {
    await expect(executeMutation({ options: deletePolarDiscountMutation, variables: { discountId: MISSING_DISCOUNT_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )

    revokePolarScope(POLAR.SCOPE.DISCOUNTS_WRITE)

    await expect(executeMutation({ options: deletePolarDiscountMutation, variables: { discountId: MISSING_DISCOUNT_ID } })).rejects.toThrow(
      ERROR_CODES.INTERNAL_ERROR.code,
    )
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR.SCOPE.DISCOUNTS_WRITE} scope`)])
  })

  it.each([
    { mutation: () => executeMutation({ options: createPolarDiscountMutation, variables: LAUNCH }) },
    { mutation: () => executeMutation({ options: deletePolarDiscountMutation, variables: { discountId: MISSING_DISCOUNT_ID } }) },
    { mutation: () => listed() },
  ])("refuses a caller without the permission", async ({ mutation }) => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: ADMIN_ID, role: AUTH.ROLE.CUSTOMER }))

    await expect(mutation()).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})
