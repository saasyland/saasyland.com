import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture, createNullableStringNull } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { changePasswordMutation } from "~/src/modules/account/use-cases/change-password"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const USER_ID = "01900000-0000-7000-8000-000000000001"

describe("changePassword", () => {
  it("changes the signed-in admin password, and answers with nothing", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const changeResult = {
      token: createNullableStringNull(),
      user: createAuthSessionFixture({ id: USER_ID }).user,
    }
    vi.spyOn(auth.api, "changePassword").mockResolvedValue(changeResult)

    await expect(
      executeMutation({ options: changePasswordMutation, variables: { currentPassword: "OldSecret1!", newPassword: "SecretPass1!" } }),
    ).resolves.toBeUndefined()
  })

  it("returns a domain error when the caller is signed out", async () => {
    signOut()

    await expect(
      executeMutation({ options: changePasswordMutation, variables: { currentPassword: "OldSecret1!", newPassword: "SecretPass1!" } }),
    ).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
  })
})
