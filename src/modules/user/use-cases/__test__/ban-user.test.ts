import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { banUserMutation } from "~/src/modules/user/use-cases/ban-user"

const HEADERS = new Headers()
const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("ban-user", () => {
  it("bans a user when the caller is an admin, and answers with nothing", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    const mutationResult = createAuthUserMutationResult({ userId: TARGET_USER_ID })
    const banUser = vi.spyOn(auth.api, "banUser").mockResolvedValue(mutationResult)

    await expect(
      executeMutation({ options: banUserMutation, variables: { banReason: "spam", userId: TARGET_USER_ID } }),
    ).resolves.toBeUndefined()
    expect(banUser).toHaveBeenCalledWith({
      body: { banReason: "spam", userId: TARGET_USER_ID },
      headers: HEADERS,
    })
  })

  it("returns a domain error when the caller is not an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(executeMutation({ options: banUserMutation, variables: { userId: TARGET_USER_ID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN,
    )
  })
})
