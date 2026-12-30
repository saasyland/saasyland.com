import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { setUserRoleMutation } from "~/src/modules/user/use-cases/set-user-role"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

describe("setUserRole", () => {
  it("sets a user role when the caller is an admin, and answers with nothing", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const mutationResult = createAuthUserMutationResult({ id: TARGET_USER_ID, role: AUTH.ROLE.CUSTOMER })
    const setRole = vi.spyOn(auth.api, "setRole").mockResolvedValue(mutationResult)

    await expect(
      executeMutation({ options: setUserRoleMutation, variables: { role: AUTH.ROLE.CUSTOMER, userId: TARGET_USER_ID } }),
    ).resolves.toBeUndefined()
    expect(setRole).toHaveBeenCalledWith({ body: { role: AUTH.ROLE.CUSTOMER, userId: TARGET_USER_ID }, headers: getRequest().headers })
  })
})
