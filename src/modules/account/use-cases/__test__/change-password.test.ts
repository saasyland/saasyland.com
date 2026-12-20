import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { createAuthSessionFixture, createNullableStringNull } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { changePasswordMutation } from "~/src/modules/account/use-cases/change-password"

const USER_ID = "01900000-0000-7000-8000-000000000001"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("change-password", () => {
  it("changes the signed-in admin password, and answers with nothing", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    const changeResult = {
      token: createNullableStringNull(),
      user: createAuthSessionFixture({ userId: USER_ID }).user,
    }
    vi.spyOn(auth.api, "changePassword").mockResolvedValue(changeResult)

    await expect(
      executeMutation({ options: changePasswordMutation, variables: { currentPassword: "OldSecret1!", newPassword: "SecretPass1!" } }),
    ).resolves.toBeUndefined()
  })

  it("returns a domain error when the caller is signed out", async () => {
    expect.hasAssertions()
    signOut()

    await expect(
      executeMutation({ options: changePasswordMutation, variables: { currentPassword: "OldSecret1!", newPassword: "SecretPass1!" } }),
    ).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
