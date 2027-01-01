import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { impersonateUserMutation } from "~/src/modules/user/use-cases/impersonate-user"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"
const FIXTURE_DATE = new Date("2024-01-01T00:00:00.000Z")

describe("impersonateUser", () => {
  it("impersonates a user when the caller is an admin, and answers with nothing", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const impersonationResult = {
      session: {
        createdAt: FIXTURE_DATE,
        expiresAt: FIXTURE_DATE,
        id: "01900000-0000-7000-8000-000000000003",
        token: "impersonated-session-token",
        updatedAt: FIXTURE_DATE,
        userId: TARGET_USER_ID,
      },
      user: createAuthUserMutationResult({ id: TARGET_USER_ID }).user,
    }
    const impersonateUser = vi.spyOn(auth.api, "impersonateUser").mockResolvedValue(impersonationResult)

    await expect(executeMutation({ options: impersonateUserMutation, variables: { userId: TARGET_USER_ID } })).resolves.toBeUndefined()
    expect(impersonateUser).toHaveBeenCalledWith({
      body: { userId: TARGET_USER_ID },
      headers: getRequest().headers,
    })
  })

  it("returns a domain error when the caller is not an admin", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: impersonateUserMutation, variables: { userId: TARGET_USER_ID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
  })
})
