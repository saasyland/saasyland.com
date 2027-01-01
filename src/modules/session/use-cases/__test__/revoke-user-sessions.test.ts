import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { revokeUserSessionsMutation } from "~/src/modules/session/use-cases/revoke-user-sessions"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

describe("revokeUserSessions", () => {
  it("revokes all sessions when the caller is an admin", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const revokeResult = { success: true }
    const revokeUserSessions = vi.spyOn(auth.api, "revokeUserSessions").mockResolvedValue(revokeResult)

    await expect(executeMutation({ options: revokeUserSessionsMutation, variables: { userId: TARGET_USER_ID } })).resolves.toMatchObject(
      revokeResult,
    )
    expect(revokeUserSessions).toHaveBeenCalledWith({
      body: { userId: TARGET_USER_ID },
      headers: getRequest().headers,
    })
  })

  it("returns a domain error when the caller is not an admin", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: revokeUserSessionsMutation, variables: { userId: TARGET_USER_ID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
  })
})
