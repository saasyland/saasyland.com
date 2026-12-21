import { describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"

import { auth } from "~/src/integrations/better-auth/auth.server"

import { requestPasswordResetMutation } from "~/src/modules/verification/use-cases/request-password-reset"

const HEADERS = new Headers()

type AuthApi = typeof auth.api

const requestPasswordResetMock = vi.hoisted(() => vi.fn<AuthApi["requestPasswordReset"]>())

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

vi.mock(import("@tanstack/react-start/server"), () => ({
  getRequest: vi.fn<() => Request>(() => new Request("http://127.0.0.1:3000/", { headers: HEADERS })),
}))

describe("request-password-reset", () => {
  it("calls auth.api.requestPasswordReset", async () => {
    requestPasswordResetMock.mockReset()
    vi.spyOn(auth.api, "requestPasswordReset").mockImplementation(requestPasswordResetMock)
    const resetRequestResult = { message: "ok", status: true }
    requestPasswordResetMock.mockResolvedValue(resetRequestResult)

    await expect(
      executeMutation({
        options: requestPasswordResetMutation,
        variables: { email: "user@example.com", redirectTo: "https://example.com/reset-password" },
      }),
    ).resolves.toStrictEqual({ sent: true })

    expect(requestPasswordResetMock).toHaveBeenCalledWith({
      body: {
        email: "user@example.com",
        redirectTo: "https://example.com/reset-password",
      },
      headers: HEADERS,
    })
  })
})
