import type * as StartServerModule from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import type { auth } from "~/src/integrations/better-auth/auth.server"
import * as authServer from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { createProductMutation } from "~/src/modules/product/use-cases/create-product"

const HEADERS = new Headers()
const USER_ID = "01900000-0000-7000-8000-000000000001"

const CREATED_ID = vi.hoisted(() => "00000000-0000-7000-8000-000000000001")

type AuthApi = typeof auth.api

const getSessionMock = vi.hoisted(() => vi.fn<AuthApi["getSession"]>())

const dbMocks = await vi.hoisted(async () => {
  const { DEFAULT_CURRENCY_CODE } = await import("~/src/modules/_core/constants/pricing")
  const { PRODUCT_STATUS, PRODUCT_TYPE } = await import("~/src/modules/product/product.constants")

  const nullableJsonValue: unknown = JSON.parse("null")
  if (nullableJsonValue !== null) {
    throw new Error("Expected JSON null")
  }

  const updatedAt = new Date("2026-07-21T12:00:00.000Z")
  const dbRow = {
    billingCycle: nullableJsonValue,
    createdAt: updatedAt,
    currency: DEFAULT_CURRENCY_CODE,
    description: "",
    id: CREATED_ID,
    name: "Pro",
    priceCents: 19_900,
    status: PRODUCT_STATUS.DRAFT,
    type: PRODUCT_TYPE.SUBSCRIPTION,
    updatedAt,
  }

  const get = vi.fn<() => Promise<typeof dbRow>>().mockResolvedValue(dbRow)
  const returning = vi.fn<() => { get: typeof get }>().mockReturnValue({ get })
  const values = vi.fn<() => { returning: typeof returning }>().mockReturnValue({ returning })
  const insertMock = vi.fn<() => { values: typeof values }>().mockReturnValue({ values })

  return { dbRow, insertMock }
})

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

vi.mock(import("@tanstack/react-start/server"), (): Partial<typeof StartServerModule> => ({
  getRequest: vi.fn(() => new Request("http://127.0.0.1:3000/", { headers: HEADERS })),
}))

vi.mock("~/src/integrations/drizzle-orm/drizzle.database", () => ({
  db: { insert: dbMocks.insertMock },
}))

describe("create-product", () => {
  it("creates a product for admins", async () => {
    expect.hasAssertions()
    getSessionMock.mockReset()
    vi.spyOn(authServer.auth.api, "getSession").mockImplementation(getSessionMock)
    getSessionMock.mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN, userId: USER_ID }))

    await expect(
      executeMutation({
        options: createProductMutation,
        variables: {
          name: "Pro",
          priceCents: 19_900,
          type: dbMocks.dbRow.type,
        },
      }),
    ).resolves.toMatchObject(dbMocks.dbRow)

    expect(dbMocks.insertMock).toHaveBeenCalledOnce()
    expect(getSessionMock).toHaveBeenCalledOnce()
  })

  it("returns a domain error when the caller is not an admin", async () => {
    expect.hasAssertions()
    getSessionMock.mockReset()
    vi.spyOn(authServer.auth.api, "getSession").mockImplementation(getSessionMock)
    getSessionMock.mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER, userId: USER_ID }))

    await expect(
      executeMutation({
        options: createProductMutation,
        variables: {
          name: "Pro",
          priceCents: 19_900,
          type: dbMocks.dbRow.type,
        },
      }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
