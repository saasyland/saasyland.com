import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { auth } from "~/src/integrations/better-auth/auth.server"

import { resetPasswordMutation } from "~/src/modules/verification/use-cases/reset-password"

import { executeMutation } from "~/src/lib/testing/lib/query"

const RESET_TOKEN = "reset-token"

const resetPasswordMock = vi.hoisted(() => vi.fn<(typeof auth.api)["resetPassword"]>())

describe("resetPassword", () => {
  it("calls auth.api.resetPassword with the token and new password", async () => {
    resetPasswordMock.mockReset()
    vi.spyOn(auth.api, "resetPassword").mockImplementation(resetPasswordMock)
    const resetResult = { status: true }
    resetPasswordMock.mockResolvedValue(resetResult)

    await expect(
      executeMutation({
        options: resetPasswordMutation,
        variables: {
          password: "NewPassword1!",
          token: RESET_TOKEN,
        },
      }),
    ).resolves.toMatchObject(resetResult)

    expect(resetPasswordMock).toHaveBeenCalledWith({
      body: { newPassword: "NewPassword1!", token: RESET_TOKEN },
      headers: getRequest().headers,
    })
  })
})
