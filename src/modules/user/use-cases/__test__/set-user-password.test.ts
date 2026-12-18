import type * as StartServerModule from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import type { auth } from "~/src/integrations/better-auth/auth.server"
import * as authServer from "~/src/integrations/better-auth/auth.server"

import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { setUserPasswordMutation } from "~/src/modules/user/use-cases/set-user-password"

const HEADERS = new Headers()
const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"
const ADMIN_USER_ID = "01900000-0000-7000-8000-000000000001"

type AuthApi = typeof auth.api

const getSessionMock = vi.hoisted(() => vi.fn<AuthApi["getSession"]>())
const setUserPasswordMock = vi.hoisted(() => vi.fn<AuthApi["setUserPassword"]>())

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

vi.mock(import("@tanstack/react-start/server"), (): Partial<typeof StartServerModule> => ({
  getRequest: vi.fn(() => new Request("http://127.0.0.1:3000/", { headers: HEADERS })),
}))

const RESET = { newPassword: "SecretPass1!", userId: TARGET_USER_ID }

const signInAsAdmin = (): void => {
  getSessionMock.mockReset()
  setUserPasswordMock.mockReset()
  vi.spyOn(authServer.auth.api, "getSession").mockImplementation(getSessionMock)
  vi.spyOn(authServer.auth.api, "setUserPassword").mockImplementation(setUserPasswordMock)
  getSessionMock.mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN, userId: ADMIN_USER_ID }))
  setUserPasswordMock.mockResolvedValue({ status: true })
}

describe("set-user-password", () => {
  it("sets a user password when the caller is an admin", async () => {
    signInAsAdmin()

    await expect(executeMutation({ options: setUserPasswordMutation, variables: RESET })).resolves.toMatchObject({ status: true })
  })

  it("limits how often one address sets passwords", async () => {
    signInAsAdmin()
    HEADERS.set(IP_ADDRESS_HEADER, "203.0.113.77")
    for (let count = 0; count < RATE_LIMITS.SENSITIVE.max; count++) {
      await executeMutation({ options: setUserPasswordMutation, variables: RESET })
    }

    await expect(executeMutation({ options: setUserPasswordMutation, variables: RESET })).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS)
    expect(setUserPasswordMock).toHaveBeenCalledTimes(RATE_LIMITS.SENSITIVE.max)
  })
})
