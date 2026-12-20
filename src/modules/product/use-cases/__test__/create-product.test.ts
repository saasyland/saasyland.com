import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { createProductMutation } from "~/src/modules/product/use-cases/create-product"

const CREATED_ID = vi.hoisted(() => "00000000-0000-7000-8000-000000000001")

const dbMocks = await vi.hoisted(async () => {
  const { DEFAULT_CURRENCY_CODE } = await import("~/src/modules/_core/constants/pricing")
  const { PRODUCT_STATUS, PRODUCT_TYPE } = await import("~/src/modules/product/product.constants")

  const updatedAt = new Date("2026-07-21T12:00:00.000Z")
  const dbRow = {
    billingCycle: null,
    createdAt: updatedAt,
    currency: DEFAULT_CURRENCY_CODE,
    description: "",
    id: CREATED_ID,
    name: "Pro",
    priceCents: 19_900,
    status: PRODUCT_STATUS.DRAFT,
    type: PRODUCT_TYPE.SUBSCRIPTION,
    updatedAt,
  }

  const get = vi.fn<() => Promise<typeof dbRow>>().mockResolvedValue(dbRow)
  const returning = vi.fn<() => { get: typeof get }>().mockReturnValue({ get })
  const values = vi.fn<() => { returning: typeof returning }>().mockReturnValue({ returning })
  const insertMock = vi.fn<() => { values: typeof values }>().mockReturnValue({ values })

  return { dbRow, insertMock }
})

vi.mock("~/src/integrations/drizzle-orm/drizzle.database", () => ({
  db: { insert: dbMocks.insertMock },
}))

afterEach(() => {
  vi.restoreAllMocks()
})

describe("create-product", () => {
  it("creates a product for admins", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(
      executeMutation({
        options: createProductMutation,
        variables: {
          name: "Pro",
          priceCents: 19_900,
          type: dbMocks.dbRow.type,
        },
      }),
    ).resolves.toMatchObject(dbMocks.dbRow)

    expect(dbMocks.insertMock).toHaveBeenCalledOnce()
    expect(auth.api.getSession).toHaveBeenCalledOnce()
  })

  it("returns a domain error when the caller is not an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(
      executeMutation({
        options: createProductMutation,
        variables: {
          name: "Pro",
          priceCents: 19_900,
          type: dbMocks.dbRow.type,
        },
      }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
