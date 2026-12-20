import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { getProduct } from "~/src/modules/product/use-cases/get-product"

const PRODUCT_ID = "01900000-0000-7000-8000-000000000002"

const dbMocks = await vi.hoisted(async () => {
  const { DEFAULT_CURRENCY_CODE } = await import("~/src/modules/_core/constants/pricing")
  const { PRODUCT_STATUS, PRODUCT_TYPE } = await import("~/src/modules/product/product.constants")

  const updatedAt = new Date("2026-07-21T12:00:00.000Z")
  const dbRow = {
    billingCycle: null,
    createdAt: updatedAt,
    currency: DEFAULT_CURRENCY_CODE,
    description: "Starter plan",
    id: "01900000-0000-7000-8000-000000000002",
    name: "Starter",
    priceCents: 9900,
    status: PRODUCT_STATUS.PUBLISHED,
    type: PRODUCT_TYPE.SUBSCRIPTION,
    updatedAt,
  }

  const limit = vi.fn<() => Promise<(typeof dbRow)[]>>().mockResolvedValue([dbRow])
  const where = vi.fn<() => { limit: typeof limit }>().mockReturnValue({ limit })
  const from = vi.fn<() => { where: typeof where }>().mockReturnValue({ where })
  const selectMock = vi.fn<() => { from: typeof from }>().mockReturnValue({ from })
  const emptyLimit = vi.fn<() => Promise<(typeof dbRow)[]>>().mockResolvedValue([])
  const emptyWhere = vi.fn<() => { limit: typeof emptyLimit }>().mockReturnValue({ limit: emptyLimit })
  const emptyFrom = vi.fn<() => { where: typeof emptyWhere }>().mockReturnValue({ where: emptyWhere })

  const mockEmptySelectOnce = (): void => {
    selectMock.mockReturnValueOnce({ from: emptyFrom })
  }

  return { dbRow, mockEmptySelectOnce, selectMock }
})

vi.mock("~/src/integrations/drizzle-orm/drizzle.database", () => ({
  db: { select: dbMocks.selectMock },
}))

afterEach(() => {
  vi.restoreAllMocks()
})

describe("get-product", () => {
  it("returns a product for admins", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(getProduct({ data: { productId: PRODUCT_ID } })).resolves.toStrictEqual(dbMocks.dbRow)

    expect(dbMocks.selectMock).toHaveBeenCalledOnce()
    expect(auth.api.getSession).toHaveBeenCalledOnce()
  })

  it("rejects with not-found when the product does not exist", async () => {
    expect.hasAssertions()
    dbMocks.mockEmptySelectOnce()
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(getProduct({ data: { productId: PRODUCT_ID } })).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND })
  })

  it("rejects when the caller is not an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(getProduct({ data: { productId: PRODUCT_ID } })).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("rejects when the caller is signed out", async () => {
    expect.hasAssertions()
    signOut()

    await expect(getProduct({ data: { productId: PRODUCT_ID } })).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
