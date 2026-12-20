import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { updateCategoryMutation } from "~/src/modules/category/use-cases/update-category"

const CATEGORY_ID = "01900000-0000-7000-8000-000000000002"

const dbMocks = await vi.hoisted(async () => {
  const { CATEGORY_ICON, CATEGORY_KIND, CATEGORY_VISIBILITY } = await import("~/src/modules/category/category.constants")
  const updatedAt = new Date("2026-07-24T12:00:00.000Z")
  const dbRow = {
    createdAt: updatedAt,
    description: "Core subscription tiers",
    icon: CATEGORY_ICON.FOLDER_OPEN,
    id: "01900000-0000-7000-8000-000000000002",
    kind: CATEGORY_KIND.CATEGORY,
    name: "Updated SaaS Plans",
    updatedAt,
    visibility: CATEGORY_VISIBILITY.PUBLIC,
  }

  const returning = vi.fn<() => Promise<(typeof dbRow)[]>>().mockResolvedValue([dbRow])
  const where = vi.fn<() => { returning: typeof returning }>().mockReturnValue({ returning })
  const set = vi.fn<() => { where: typeof where }>().mockReturnValue({ where })
  const updateMock = vi.fn<() => { set: typeof set }>().mockReturnValue({ set })
  const emptyReturning = vi.fn<() => Promise<(typeof dbRow)[]>>().mockResolvedValue([])
  const emptyWhere = vi.fn<() => { returning: typeof emptyReturning }>().mockReturnValue({ returning: emptyReturning })
  const emptySet = vi.fn<() => { where: typeof emptyWhere }>().mockReturnValue({ where: emptyWhere })

  const mockEmptyUpdateOnce = (): void => {
    updateMock.mockReturnValueOnce({ set: emptySet })
  }

  return { dbRow, mockEmptyUpdateOnce, updateMock }
})

vi.mock("~/src/integrations/drizzle-orm/drizzle.database", () => ({
  db: { update: dbMocks.updateMock },
}))

afterEach(() => {
  vi.restoreAllMocks()
})

describe("update-category", () => {
  it("updates a category for admins", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(
      executeMutation({
        options: updateCategoryMutation,
        variables: {
          categoryId: CATEGORY_ID,
          name: "Updated SaaS Plans",
        },
      }),
    ).resolves.toMatchObject(dbMocks.dbRow)

    expect(dbMocks.updateMock).toHaveBeenCalledOnce()
    expect(auth.api.getSession).toHaveBeenCalledOnce()
  })

  it("returns not found when the category does not exist", async () => {
    expect.hasAssertions()
    dbMocks.mockEmptyUpdateOnce()
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(
      executeMutation({
        options: updateCategoryMutation,
        variables: {
          categoryId: CATEGORY_ID,
          name: "Missing",
        },
      }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND)
  })

  it("returns a domain error when the caller is not an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(
      executeMutation({
        options: updateCategoryMutation,
        variables: {
          categoryId: CATEGORY_ID,
          name: "Updated SaaS Plans",
        },
      }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
