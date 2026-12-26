import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { disableTwoFactorMutation } from "~/src/modules/two-factor/use-cases/disable-two-factor"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const HEADERS = new Headers()

afterEach(() => {
  vi.restoreAllMocks()
})

describe("disable-two-factor", () => {
  it("calls auth.api.disableTwoFactor for admins", async () => {
    signInAs({ role: ROLE_CODES.ADMIN })
    const disableTwoFactor = vi.spyOn(auth.api, "disableTwoFactor").mockResolvedValue({ status: true })

    await expect(executeMutation({ options: disableTwoFactorMutation, variables: { password: "SecretPass1!" } })).resolves.toMatchObject({
      status: true,
    })
    expect(disableTwoFactor).toHaveBeenCalledWith({ body: { password: "SecretPass1!" }, headers: HEADERS })
  })

  it("returns a domain error when the caller is signed out", async () => {
    signOut()

    await expect(executeMutation({ options: disableTwoFactorMutation, variables: { password: "SecretPass1!" } })).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED,
    )
  })
})
