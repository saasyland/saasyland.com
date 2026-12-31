import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { CATEGORY } from "~/src/modules/category/category.constants"
import { category } from "~/src/modules/category/category.schema"
import { createCategoryMutation } from "~/src/modules/category/use-cases/create-category"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const VARIABLES = { kind: CATEGORY.KIND.COLLECTION, name: "SaaS plans" }

beforeEach(async () => {
  await db.delete(category)
})

describe("createCategory", () => {
  it("stores the category an admin creates, with the table's defaults", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

    const created = await executeMutation({ options: createCategoryMutation, variables: VARIABLES })

    expect(created).toMatchObject({
      ...VARIABLES,
      description: "",
      icon: CATEGORY.ICON.FOLDER_OPEN,
      visibility: CATEGORY.VISIBILITY.PUBLIC,
    })
    await expect(db.select().from(category)).resolves.toStrictEqual([created])
  })

  it("refuses a customer and stores nothing", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: createCategoryMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
    await expect(db.select().from(category)).resolves.toStrictEqual([])
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(executeMutation({ options: createCategoryMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
  })
})
