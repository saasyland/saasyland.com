import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { deleteCategoryMutation } from "~/src/modules/category/use-cases/delete-category"

const CATEGORY_ID = "01900000-0000-7000-8000-000000000002"

const dbMocks = vi.hoisted(() => {
  const returning = vi.fn<() => Promise<{ id: string }[]>>().mockResolvedValue([{ id: "01900000-0000-7000-8000-000000000002" }])
  const where = vi.fn<() => { returning: typeof returning }>().mockReturnValue({ returning })
  const deleteMock = vi.fn<() => { where: typeof where }>().mockReturnValue({ where })
  const emptyReturning = vi.fn<() => Promise<{ id: string }[]>>().mockResolvedValue([])
  const emptyWhere = vi.fn<() => { returning: typeof emptyReturning }>().mockReturnValue({ returning: emptyReturning })

  const mockEmptyDeleteOnce = (): void => {
    deleteMock.mockReturnValueOnce({ where: emptyWhere })
  }

  return { deleteMock, mockEmptyDeleteOnce }
})

vi.mock("~/src/integrations/drizzle-orm/drizzle.database", () => ({
  db: { delete: dbMocks.deleteMock },
}))

afterEach(() => {
  vi.restoreAllMocks()
})

describe("delete-category", () => {
  it("deletes a category for admins", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(executeMutation({ options: deleteCategoryMutation, variables: { categoryId: CATEGORY_ID } })).resolves.toMatchObject({
      id: CATEGORY_ID,
    })

    expect(dbMocks.deleteMock).toHaveBeenCalledOnce()
    expect(auth.api.getSession).toHaveBeenCalledOnce()
  })

  it("returns not found when the category does not exist", async () => {
    expect.hasAssertions()
    dbMocks.mockEmptyDeleteOnce()
    signInAs({ role: ROLE_CODES.ADMIN })

    await expect(executeMutation({ options: deleteCategoryMutation, variables: { categoryId: CATEGORY_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND,
    )
  })

  it("returns a domain error when the caller is not an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(executeMutation({ options: deleteCategoryMutation, variables: { categoryId: CATEGORY_ID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN,
    )
  })
})
