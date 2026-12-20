import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { renameUserMutation } from "~/src/modules/user/use-cases/rename-user"

const HEADERS = new Headers()
const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("rename-user", () => {
  it("renames the user through auth.api.adminUpdateUser, and answers with nothing", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    const updatedUser = createAuthUserMutationResult({ userId: TARGET_USER_ID }).user
    const adminUpdateUser = vi.spyOn(auth.api, "adminUpdateUser").mockResolvedValue(updatedUser)

    await expect(
      executeMutation({ options: renameUserMutation, variables: { name: "Updated Name", userId: TARGET_USER_ID } }),
    ).resolves.toBeUndefined()

    expect(adminUpdateUser).toHaveBeenCalledExactlyOnceWith({
      body: { data: { name: "Updated Name" }, userId: TARGET_USER_ID },
      headers: HEADERS,
    })
  })

  it("rejects an empty name before calling Better Auth", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    const adminUpdateUser = vi.spyOn(auth.api, "adminUpdateUser")

    await expect(executeMutation({ options: renameUserMutation, variables: { name: "", userId: TARGET_USER_ID } })).rejects.toThrow(
      ERROR_CODES.VALIDATION,
    )

    expect(adminUpdateUser).not.toHaveBeenCalled()
  })

  it("returns a domain error when the caller is not an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.CUSTOMER })
    const adminUpdateUser = vi.spyOn(auth.api, "adminUpdateUser")

    await expect(
      executeMutation({ options: renameUserMutation, variables: { name: "Updated Name", userId: TARGET_USER_ID } }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN)

    expect(adminUpdateUser).not.toHaveBeenCalled()
  })
})
