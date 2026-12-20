import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { getCategory } from "~/src/modules/category/use-cases/get-category"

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
    name: "SaaS Plans",
    updatedAt,
    visibility: CATEGORY_VISIBILITY.PUBLIC,
  }

  const limit = vi.fn<() => Promise<(typeof dbRow)[]>>().mockResolvedValue([dbRow])
  const where = vi.fn<() => { limit: typeof limit }>().mockReturnValue({ limit })
  const from = vi.fn<() => { where: typeof where }>().mockReturnValue({ where })
  const selectMock = vi.fn<() => { from: typeof from }>().mockReturnValue({ from })
  const emptyLimit = vi.fn<() => Promise<(typeof dbRow)[]>>().mockResolvedValue([])
  const emptyWhere = vi.fn<() => { limit: typeof emptyLimit }>().mockReturnValue({ limit: emptyLimit })
  const emptyFrom = vi.fn<() => { where: typeof emptyWhere }>().mockReturnValue({ where: emptyWhere })

  const mockEmptySelectOnce = (): void => {
    selectMock.mockReturnValueOnce({ from: emptyFrom })
  }

  return { dbRow, mockEmptySelectOnce, selectMock }
})

vi.mock("~/src/integrations/drizzle-orm/drizzle.database", () => ({
  db: { select: dbMocks.selectMock },
}))

afterEach(() => {
  vi.restoreAllMocks()
})

describe("get-category", () => {
  it("returns a category for admins", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(getCategory({ data: { categoryId: CATEGORY_ID } })).resolves.toStrictEqual(dbMocks.dbRow)

    expect(dbMocks.selectMock).toHaveBeenCalledOnce()
    expect(auth.api.getSession).toHaveBeenCalledOnce()
  })

  it("rejects with not-found when the category does not exist", async () => {
    expect.hasAssertions()
    dbMocks.mockEmptySelectOnce()
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(getCategory({ data: { categoryId: CATEGORY_ID } })).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND })
  })

  it("rejects when the caller is not an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(getCategory({ data: { categoryId: CATEGORY_ID } })).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("rejects when the caller is signed out", async () => {
    expect.hasAssertions()
    signOut()

    await expect(getCategory({ data: { categoryId: CATEGORY_ID } })).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
