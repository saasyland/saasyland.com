import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { auth } from "~/src/integrations/better-auth/auth.server"

import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"

import { executeMutation } from "~/src/lib/testing/lib/query"

const sendVerificationEmailMock = vi.hoisted(() => vi.fn<(typeof auth.api)["sendVerificationEmail"]>())

describe("sendVerificationEmail", () => {
  it("calls auth.api.sendVerificationEmail", async () => {
    sendVerificationEmailMock.mockReset()
    sendVerificationEmailMock.mockResolvedValue({ status: true })
    vi.spyOn(auth.api, "sendVerificationEmail").mockImplementation(sendVerificationEmailMock)

    await expect(
      executeMutation({
        options: sendVerificationEmailMutation,
        variables: { callbackURL: "https://example.com/en/app", email: "ada@example.com" },
      }),
    ).resolves.toStrictEqual({ sent: true })
    expect(sendVerificationEmailMock).toHaveBeenCalledWith({
      body: { callbackURL: "https://example.com/en/app", email: "ada@example.com" },
      headers: getRequest().headers,
    })
  })
})
