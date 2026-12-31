import { asc } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { category } from "~/src/modules/category/category.schema"
import { deleteCategoryMutation } from "~/src/modules/category/use-cases/delete-category"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const CATEGORY_ID = "01900000-0000-7000-8000-000000000002"
const OTHER_ID = "01900000-0000-7000-8000-000000000003"

const storedIds = () => db.select({ id: category.id }).from(category).orderBy(asc(category.id))

beforeEach(async () => {
  await db.delete(category)
  await db.insert(category).values([
    { id: CATEGORY_ID, name: "Starter" },
    { id: OTHER_ID, name: "Pro" },
  ])
})

describe("deleteCategory", () => {
  it("deletes the category an admin names and keeps the others", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: deleteCategoryMutation, variables: { categoryId: CATEGORY_ID } })).resolves.toStrictEqual({
      id: CATEGORY_ID,
    })
    await expect(storedIds()).resolves.toStrictEqual([{ id: OTHER_ID }])
  })

  it("answers not found when the category does not exist", async () => {
    await db.delete(category)
    signInAs({ role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: deleteCategoryMutation, variables: { categoryId: CATEGORY_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })

  it("refuses a customer and deletes nothing", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: deleteCategoryMutation, variables: { categoryId: CATEGORY_ID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
    await expect(storedIds()).resolves.toStrictEqual([{ id: CATEGORY_ID }, { id: OTHER_ID }])
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(executeMutation({ options: deleteCategoryMutation, variables: { categoryId: CATEGORY_ID } })).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED.code,
    )
  })
})
