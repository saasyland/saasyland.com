import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { product } from "~/src/modules/product/product.schema"
import { getProduct } from "~/src/modules/product/use-cases/get-product"

const PRODUCT_ID = "01900000-0000-7000-8000-000000000002"
const OTHER_ID = "01900000-0000-7000-8000-000000000003"

beforeEach(async () => {
  await db.delete(product)
  await db.insert(product).values([
    { id: PRODUCT_ID, name: "Starter" },
    { id: OTHER_ID, name: "Pro" },
  ])
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("get-product", () => {
  it("returns the product an admin asks for", async () => {
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(getProduct({ data: { productId: OTHER_ID } })).resolves.toMatchObject({ id: OTHER_ID, name: "Pro" })
  })

  it("answers not found when the product does not exist", async () => {
    await db.delete(product)
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(getProduct({ data: { productId: PRODUCT_ID } })).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND })
  })

  it("refuses a customer", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(getProduct({ data: { productId: PRODUCT_ID } })).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(getProduct({ data: { productId: PRODUCT_ID } })).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
