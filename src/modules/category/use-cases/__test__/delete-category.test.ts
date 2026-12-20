import { asc } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { category } from "~/src/modules/category/category.schema"
import { deleteCategoryMutation } from "~/src/modules/category/use-cases/delete-category"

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

afterEach(() => {
  vi.restoreAllMocks()
})

describe("delete-category", () => {
  it("deletes the category an admin names and keeps the others", async () => {
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(executeMutation({ options: deleteCategoryMutation, variables: { categoryId: CATEGORY_ID } })).resolves.toStrictEqual({
      id: CATEGORY_ID,
    })
    await expect(storedIds()).resolves.toStrictEqual([{ id: OTHER_ID }])
  })

  it("answers not found when the category does not exist", async () => {
    await db.delete(category)
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(executeMutation({ options: deleteCategoryMutation, variables: { categoryId: CATEGORY_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND,
    )
  })

  it("refuses a customer and deletes nothing", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(executeMutation({ options: deleteCategoryMutation, variables: { categoryId: CATEGORY_ID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN,
    )
    await expect(storedIds()).resolves.toStrictEqual([{ id: CATEGORY_ID }, { id: OTHER_ID }])
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(executeMutation({ options: deleteCategoryMutation, variables: { categoryId: CATEGORY_ID } })).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED,
    )
  })
})
