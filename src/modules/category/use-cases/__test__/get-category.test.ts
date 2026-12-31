import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { category } from "~/src/modules/category/category.schema"
import { getCategory } from "~/src/modules/category/use-cases/get-category"

import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const CATEGORY_ID = "01900000-0000-7000-8000-000000000002"
const OTHER_ID = "01900000-0000-7000-8000-000000000003"

beforeEach(async () => {
  await db.delete(category)
  await db.insert(category).values([
    { id: CATEGORY_ID, name: "Starter" },
    { id: OTHER_ID, name: "Pro" },
  ])
})

describe(getCategory, () => {
  it("returns the category an admin asks for", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

    await expect(getCategory({ data: { categoryId: OTHER_ID } })).resolves.toMatchObject({ id: OTHER_ID, name: "Pro" })
  })

  it("answers not found when the category does not exist", async () => {
    await db.delete(category)
    signInAs({ role: AUTH.ROLE.ADMIN })

    await expect(getCategory({ data: { categoryId: CATEGORY_ID } })).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND.code })
  })

  it("refuses a customer", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(getCategory({ data: { categoryId: CATEGORY_ID } })).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(getCategory({ data: { categoryId: CATEGORY_ID } })).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED.code })
  })
})
