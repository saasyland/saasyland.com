import { asc } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { category } from "~/src/modules/category/category.schema"
import { updateCategoryMutation } from "~/src/modules/category/use-cases/update-category"

const CATEGORY_ID = "01900000-0000-7000-8000-000000000002"
const OTHER_ID = "01900000-0000-7000-8000-000000000003"
const VARIABLES = { categoryId: CATEGORY_ID, name: "Starter 2" }

const storedNames = () => db.select({ id: category.id, name: category.name }).from(category).orderBy(asc(category.id))

beforeEach(async () => {
  await db.delete(category)
  await db.insert(category).values([
    { description: "For one project", id: CATEGORY_ID, name: "Starter" },
    { id: OTHER_ID, name: "Pro" },
  ])
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("update-category", () => {
  it("changes only the fields an admin sends, and only on that category", async () => {
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(executeMutation({ options: updateCategoryMutation, variables: VARIABLES })).resolves.toMatchObject({
      description: "For one project",
      id: CATEGORY_ID,
      name: "Starter 2",
    })
    await expect(storedNames()).resolves.toStrictEqual([
      { id: CATEGORY_ID, name: "Starter 2" },
      { id: OTHER_ID, name: "Pro" },
    ])
  })

  it("answers not found when the category does not exist", async () => {
    await db.delete(category)
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(executeMutation({ options: updateCategoryMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.NOT_FOUND)
  })

  it("refuses a customer and changes nothing", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(executeMutation({ options: updateCategoryMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.FORBIDDEN)
    await expect(storedNames()).resolves.toStrictEqual([
      { id: CATEGORY_ID, name: "Starter" },
      { id: OTHER_ID, name: "Pro" },
    ])
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(executeMutation({ options: updateCategoryMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
