import type * as StartServerModule from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import type { auth } from "~/src/integrations/better-auth/auth.server"
import * as authServer from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { updateCategoryMutation } from "~/src/modules/category/use-cases/update-category"

const HEADERS = new Headers()
const CATEGORY_ID = "01900000-0000-7000-8000-000000000002"
const USER_ID = "01900000-0000-7000-8000-000000000001"

type AuthApi = typeof auth.api

const getSessionMock = vi.hoisted(() => vi.fn<AuthApi["getSession"]>())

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

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

vi.mock(import("@tanstack/react-start/server"), (): Partial<typeof StartServerModule> => ({
  getRequest: vi.fn(() => new Request("http://127.0.0.1:3000/", { headers: HEADERS })),
}))

vi.mock("~/src/integrations/drizzle-orm/drizzle.database", () => ({
  db: { update: dbMocks.updateMock },
}))

describe("update-category", () => {
  it("updates a category for admins", async () => {
    expect.hasAssertions()
    getSessionMock.mockReset()
    vi.spyOn(authServer.auth.api, "getSession").mockImplementation(getSessionMock)
    getSessionMock.mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN, userId: USER_ID }))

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
    expect(getSessionMock).toHaveBeenCalledOnce()
  })

  it("returns not found when the category does not exist", async () => {
    expect.hasAssertions()
    getSessionMock.mockReset()
    dbMocks.mockEmptyUpdateOnce()
    vi.spyOn(authServer.auth.api, "getSession").mockImplementation(getSessionMock)
    getSessionMock.mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN, userId: USER_ID }))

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
    getSessionMock.mockReset()
    vi.spyOn(authServer.auth.api, "getSession").mockImplementation(getSessionMock)
    getSessionMock.mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER, userId: USER_ID }))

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
