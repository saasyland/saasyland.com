import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { banUserMutation } from "~/src/modules/user/use-cases/ban-user"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

describe("banUser", () => {
  it("bans a user when the caller is an admin, and answers with nothing", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const mutationResult = createAuthUserMutationResult({ id: TARGET_USER_ID })
    const banUser = vi.spyOn(auth.api, "banUser").mockResolvedValue(mutationResult)

    await expect(
      executeMutation({ options: banUserMutation, variables: { banReason: "spam", userId: TARGET_USER_ID } }),
    ).resolves.toBeUndefined()
    expect(banUser).toHaveBeenCalledWith({
      body: { banReason: "spam", userId: TARGET_USER_ID },
      headers: getRequest().headers,
    })
  })

  it("returns a domain error when the caller is not an admin", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: banUserMutation, variables: { userId: TARGET_USER_ID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
  })
})
