import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { category } from "~/src/modules/category/category.schema"
import { getCategory } from "~/src/modules/category/use-cases/get-category"

const CATEGORY_ID = "01900000-0000-7000-8000-000000000002"
const OTHER_ID = "01900000-0000-7000-8000-000000000003"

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

describe("get-category", () => {
  it("returns the category an admin asks for", async () => {
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(getCategory({ data: { categoryId: OTHER_ID } })).resolves.toMatchObject({ id: OTHER_ID, name: "Pro" })
  })

  it("answers not found when the category does not exist", async () => {
    await db.delete(category)
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(getCategory({ data: { categoryId: CATEGORY_ID } })).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND })
  })

  it("refuses a customer", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(getCategory({ data: { categoryId: CATEGORY_ID } })).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(getCategory({ data: { categoryId: CATEGORY_ID } })).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
