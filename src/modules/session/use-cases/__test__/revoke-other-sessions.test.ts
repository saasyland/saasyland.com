import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { revokeOtherSessionsMutation } from "~/src/modules/session/use-cases/revoke-other-sessions"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("revoke-other-sessions", () => {
  it("revokes other sessions for admins", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    vi.spyOn(auth.api, "revokeOtherSessions").mockResolvedValue({ status: true })

    await expect(executeMutation({ options: revokeOtherSessionsMutation, variables: undefined })).resolves.toMatchObject({ status: true })
  })

  it("returns a domain error when the caller is signed out", async () => {
    expect.hasAssertions()
    signOut()

    await expect(executeMutation({ options: revokeOtherSessionsMutation, variables: undefined })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
