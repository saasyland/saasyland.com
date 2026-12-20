import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { revokeUserSessionsMutation } from "~/src/modules/session/use-cases/revoke-user-sessions"

const HEADERS = new Headers()
const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("revoke-user-sessions", () => {
  it("revokes all sessions when the caller is an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    const revokeResult = { success: true }
    const revokeUserSessions = vi.spyOn(auth.api, "revokeUserSessions").mockResolvedValue(revokeResult)

    await expect(executeMutation({ options: revokeUserSessionsMutation, variables: { userId: TARGET_USER_ID } })).resolves.toMatchObject(
      revokeResult,
    )
    expect(revokeUserSessions).toHaveBeenCalledWith({
      body: { userId: TARGET_USER_ID },
      headers: HEADERS,
    })
  })

  it("returns a domain error when the caller is not an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(executeMutation({ options: revokeUserSessionsMutation, variables: { userId: TARGET_USER_ID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN,
    )
  })
})
