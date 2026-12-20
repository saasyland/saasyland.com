import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { impersonateUserMutation } from "~/src/modules/user/use-cases/impersonate-user"

const HEADERS = new Headers()
const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"
const FIXTURE_DATE = new Date("2024-01-01T00:00:00.000Z")

afterEach(() => {
  vi.restoreAllMocks()
})

describe("impersonate-user", () => {
  it("impersonates a user when the caller is an admin, and answers with nothing", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    const impersonationResult = {
      session: {
        createdAt: FIXTURE_DATE,
        expiresAt: FIXTURE_DATE,
        id: "01900000-0000-7000-8000-000000000003",
        token: "impersonated-session-token",
        updatedAt: FIXTURE_DATE,
        userId: TARGET_USER_ID,
      },
      user: createAuthUserMutationResult({ userId: TARGET_USER_ID }).user,
    }
    const impersonateUser = vi.spyOn(auth.api, "impersonateUser").mockResolvedValue(impersonationResult)

    await expect(executeMutation({ options: impersonateUserMutation, variables: { userId: TARGET_USER_ID } })).resolves.toBeUndefined()
    expect(impersonateUser).toHaveBeenCalledWith({
      body: { userId: TARGET_USER_ID },
      headers: HEADERS,
    })
  })

  it("returns a domain error when the caller is not an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(executeMutation({ options: impersonateUserMutation, variables: { userId: TARGET_USER_ID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN,
    )
  })
})
