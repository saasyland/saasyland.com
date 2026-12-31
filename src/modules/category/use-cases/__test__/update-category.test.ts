import { asc } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { category } from "~/src/modules/category/category.schema"
import { updateCategoryMutation } from "~/src/modules/category/use-cases/update-category"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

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

describe("updateCategory", () => {
  it("changes only the fields an admin sends, and only on that category", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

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
    signInAs({ role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: updateCategoryMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })

  it("refuses a customer and changes nothing", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: updateCategoryMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
    await expect(storedNames()).resolves.toStrictEqual([
      { id: CATEGORY_ID, name: "Starter" },
      { id: OTHER_ID, name: "Pro" },
    ])
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(executeMutation({ options: updateCategoryMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
  })
})
