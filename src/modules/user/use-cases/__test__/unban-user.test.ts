import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { unbanUserMutation } from "~/src/modules/user/use-cases/unban-user"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

describe("unbanUser", () => {
  it("unbans a user when the caller is an admin, and answers with nothing", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const mutationResult = createAuthUserMutationResult({ id: TARGET_USER_ID })
    const unbanUser = vi.spyOn(auth.api, "unbanUser").mockResolvedValue(mutationResult)

    await expect(executeMutation({ options: unbanUserMutation, variables: { userId: TARGET_USER_ID } })).resolves.toBeUndefined()
    expect(unbanUser).toHaveBeenCalledWith({ body: { userId: TARGET_USER_ID }, headers: getRequest().headers })
  })
})
