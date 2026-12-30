import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { verifyTotpMutation } from "~/src/modules/two-factor/use-cases/verify-totp"

import { executeMutation } from "~/src/lib/testing/lib/query"

const USER_ID = "01900000-0000-7000-8000-000000000001"

const verifyTotpMock = vi.hoisted(() => vi.fn<(typeof auth.api)["verifyTOTP"]>())

describe("verifyTotp", () => {
  it("calls auth.api.verifyTOTP with the submitted code, and answers with nothing", async () => {
    verifyTotpMock.mockReset()
    vi.spyOn(auth.api, "verifyTOTP").mockImplementation(verifyTotpMock)
    const verifyResult = { token: "session-token", user: createAuthSessionFixture({ id: USER_ID }).user }
    verifyTotpMock.mockResolvedValue(verifyResult)

    await expect(executeMutation({ options: verifyTotpMutation, variables: { code: "123456" } })).resolves.toBeUndefined()
    expect(verifyTotpMock).toHaveBeenCalledWith({
      body: { code: "123456" },
      headers: getRequest().headers,
    })
  })
})
