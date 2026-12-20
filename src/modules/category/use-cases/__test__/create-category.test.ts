import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { CATEGORY_ICON, CATEGORY_KIND, CATEGORY_VISIBILITY } from "~/src/modules/category/category.constants"
import { category } from "~/src/modules/category/category.schema"
import { createCategoryMutation } from "~/src/modules/category/use-cases/create-category"

const VARIABLES = { kind: CATEGORY_KIND.COLLECTION, name: "SaaS plans" }

beforeEach(async () => {
  await db.delete(category)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("create-category", () => {
  it("stores the category an admin creates, with the table's defaults", async () => {
    signInAs({ role: ROLE_CODES.ADMIN })

    const created = await executeMutation({ options: createCategoryMutation, variables: VARIABLES })

    expect(created).toMatchObject({
      ...VARIABLES,
      description: "",
      icon: CATEGORY_ICON.FOLDER_OPEN,
      visibility: CATEGORY_VISIBILITY.PUBLIC,
    })
    await expect(db.select().from(category)).resolves.toStrictEqual([created])
  })

  it("refuses a customer and stores nothing", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(executeMutation({ options: createCategoryMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.FORBIDDEN)
    await expect(db.select().from(category)).resolves.toStrictEqual([])
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(executeMutation({ options: createCategoryMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
