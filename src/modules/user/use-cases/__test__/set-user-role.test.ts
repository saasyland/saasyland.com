import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { setUserRoleMutation } from "~/src/modules/user/use-cases/set-user-role"

const HEADERS = new Headers()
const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("set-user-role", () => {
  it("sets a user role when the caller is an admin, and answers with nothing", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    const mutationResult = createAuthUserMutationResult({ role: ROLE_CODES.CUSTOMER, userId: TARGET_USER_ID })
    const setRole = vi.spyOn(auth.api, "setRole").mockResolvedValue(mutationResult)

    await expect(
      executeMutation({ options: setUserRoleMutation, variables: { role: ROLE_CODES.CUSTOMER, userId: TARGET_USER_ID } }),
    ).resolves.toBeUndefined()
    expect(setRole).toHaveBeenCalledWith({ body: { role: ROLE_CODES.CUSTOMER, userId: TARGET_USER_ID }, headers: HEADERS })
  })
})
