import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { verifyBackupCodeMutation } from "~/src/modules/two-factor/use-cases/verify-backup-code"

import { executeMutation } from "~/src/lib/testing/lib/query"

const USER_ID = "01900000-0000-7000-8000-000000000001"

const verifyBackupCodeMock = vi.hoisted(() => vi.fn<(typeof auth.api)["verifyBackupCode"]>())

describe("verifyBackupCode", () => {
  it("calls auth.api.verifyBackupCode with the submitted code, and answers with nothing", async () => {
    verifyBackupCodeMock.mockReset()
    vi.spyOn(auth.api, "verifyBackupCode").mockImplementation(verifyBackupCodeMock)
    const verifyResult = { token: "session-token", user: createAuthSessionFixture({ id: USER_ID }).user }
    verifyBackupCodeMock.mockResolvedValue(verifyResult)

    await expect(executeMutation({ options: verifyBackupCodeMutation, variables: { code: "backup-code" } })).resolves.toBeUndefined()
    expect(verifyBackupCodeMock).toHaveBeenCalledWith({
      body: { code: "backup-code" },
      headers: getRequest().headers,
    })
  })
})
