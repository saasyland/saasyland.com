import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { enableTwoFactorMutation } from "~/src/modules/two-factor/use-cases/enable-two-factor"

const HEADERS = new Headers()

afterEach(() => {
  vi.restoreAllMocks()
})

describe("enable-two-factor", () => {
  it("calls auth.api.enableTwoFactor for admins", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    const enableTwoFactor = vi
      .spyOn(auth.api, "enableTwoFactor")
      .mockResolvedValue({ backupCodes: ["code-1"], method: "totp", totpURI: "otpauth://totp" })

    await expect(executeMutation({ options: enableTwoFactorMutation, variables: { password: "SecretPass1!" } })).resolves.toMatchObject({
      backupCodes: ["code-1"],
      totpURI: "otpauth://totp",
    })
    expect(enableTwoFactor).toHaveBeenCalledWith({ body: { password: "SecretPass1!" }, headers: HEADERS })
  })

  it("returns a domain error when the caller is signed out", async () => {
    expect.hasAssertions()
    signOut()

    await expect(executeMutation({ options: enableTwoFactorMutation, variables: { password: "SecretPass1!" } })).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED,
    )
  })
})
