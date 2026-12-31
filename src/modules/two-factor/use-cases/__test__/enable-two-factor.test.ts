import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { enableTwoFactorMutation } from "~/src/modules/two-factor/use-cases/enable-two-factor"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

describe("enableTwoFactor", () => {
  it("calls auth.api.enableTwoFactor for admins", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const enableTwoFactor = vi
      .spyOn(auth.api, "enableTwoFactor")
      .mockResolvedValue({ backupCodes: ["code-1"], method: "totp", totpURI: "otpauth://totp" })

    await expect(executeMutation({ options: enableTwoFactorMutation, variables: { password: "SecretPass1!" } })).resolves.toMatchObject({
      backupCodes: ["code-1"],
      totpURI: "otpauth://totp",
    })
    expect(enableTwoFactor).toHaveBeenCalledWith({ body: { password: "SecretPass1!" }, headers: getRequest().headers })
  })

  it("returns a domain error when the caller is signed out", async () => {
    signOut()

    await expect(executeMutation({ options: enableTwoFactorMutation, variables: { password: "SecretPass1!" } })).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED.code,
    )
  })
})
