import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { renameUserMutation } from "~/src/modules/user/use-cases/rename-user"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

describe("renameUser", () => {
  it("renames the user through auth.api.adminUpdateUser, and answers with nothing", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const updatedUser = createAuthUserMutationResult({ id: TARGET_USER_ID }).user
    const adminUpdateUser = vi.spyOn(auth.api, "adminUpdateUser").mockResolvedValue(updatedUser)

    await expect(
      executeMutation({ options: renameUserMutation, variables: { name: "Updated Name", userId: TARGET_USER_ID } }),
    ).resolves.toBeUndefined()

    expect(adminUpdateUser).toHaveBeenCalledExactlyOnceWith({
      body: { data: { name: "Updated Name" }, userId: TARGET_USER_ID },
      headers: getRequest().headers,
    })
  })

  it("rejects an empty name before calling Better Auth", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const adminUpdateUser = vi.spyOn(auth.api, "adminUpdateUser")

    await expect(executeMutation({ options: renameUserMutation, variables: { name: "", userId: TARGET_USER_ID } })).rejects.toThrow(
      ERROR_CODES.VALIDATION_ERROR.code,
    )

    expect(adminUpdateUser).not.toHaveBeenCalled()
  })

  it("returns a domain error when the caller is not an admin", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })
    const adminUpdateUser = vi.spyOn(auth.api, "adminUpdateUser")

    await expect(
      executeMutation({ options: renameUserMutation, variables: { name: "Updated Name", userId: TARGET_USER_ID } }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)

    expect(adminUpdateUser).not.toHaveBeenCalled()
  })
})
