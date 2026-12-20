import { asc } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { product } from "~/src/modules/product/product.schema"
import { deleteProductMutation } from "~/src/modules/product/use-cases/delete-product"

const PRODUCT_ID = "01900000-0000-7000-8000-000000000002"
const OTHER_ID = "01900000-0000-7000-8000-000000000003"

const storedIds = () => db.select({ id: product.id }).from(product).orderBy(asc(product.id))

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

describe("delete-product", () => {
  it("deletes the product an admin names and keeps the others", async () => {
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(executeMutation({ options: deleteProductMutation, variables: { productId: PRODUCT_ID } })).resolves.toStrictEqual({
      id: PRODUCT_ID,
    })
    await expect(storedIds()).resolves.toStrictEqual([{ id: OTHER_ID }])
  })

  it("answers not found when the product does not exist", async () => {
    await db.delete(product)
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(executeMutation({ options: deleteProductMutation, variables: { productId: PRODUCT_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND,
    )
  })

  it("refuses a customer and deletes nothing", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(executeMutation({ options: deleteProductMutation, variables: { productId: PRODUCT_ID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN,
    )
    await expect(storedIds()).resolves.toStrictEqual([{ id: PRODUCT_ID }, { id: OTHER_ID }])
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(executeMutation({ options: deleteProductMutation, variables: { productId: PRODUCT_ID } })).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED,
    )
  })
})
