import { asc } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { product } from "~/src/modules/product/product.schema"
import { updateProductMutation } from "~/src/modules/product/use-cases/update-product"

const PRODUCT_ID = "01900000-0000-7000-8000-000000000002"
const OTHER_ID = "01900000-0000-7000-8000-000000000003"
const VARIABLES = { name: "Starter 2", productId: PRODUCT_ID }

const storedNames = () => db.select({ id: product.id, name: product.name }).from(product).orderBy(asc(product.id))

beforeEach(async () => {
  await db.delete(product)
  await db.insert(product).values([
    { description: "For one project", id: PRODUCT_ID, name: "Starter" },
    { id: OTHER_ID, name: "Pro" },
  ])
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("update-product", () => {
  it("changes only the fields an admin sends, and only on that product", async () => {
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(executeMutation({ options: updateProductMutation, variables: VARIABLES })).resolves.toMatchObject({
      description: "For one project",
      id: PRODUCT_ID,
      name: "Starter 2",
    })
    await expect(storedNames()).resolves.toStrictEqual([
      { id: PRODUCT_ID, name: "Starter 2" },
      { id: OTHER_ID, name: "Pro" },
    ])
  })

  it("answers not found when the product does not exist", async () => {
    await db.delete(product)
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(executeMutation({ options: updateProductMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.NOT_FOUND)
  })

  it("refuses a customer and changes nothing", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(executeMutation({ options: updateProductMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.FORBIDDEN)
    await expect(storedNames()).resolves.toStrictEqual([
      { id: PRODUCT_ID, name: "Starter" },
      { id: OTHER_ID, name: "Pro" },
    ])
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(executeMutation({ options: updateProductMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
