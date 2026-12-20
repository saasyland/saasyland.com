import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { unbanUserMutation } from "~/src/modules/user/use-cases/unban-user"

const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("unban-user", () => {
  it("unbans a user when the caller is an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    const mutationResult = createAuthUserMutationResult({ userId: TARGET_USER_ID })
    vi.spyOn(auth.api, "unbanUser").mockResolvedValue(mutationResult)

    await expect(executeMutation({ options: unbanUserMutation, variables: { userId: TARGET_USER_ID } })).resolves.toMatchObject(
      mutationResult,
    )
  })
})
