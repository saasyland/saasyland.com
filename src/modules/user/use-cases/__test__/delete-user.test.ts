import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { deleteUserMutation } from "~/src/modules/user/use-cases/delete-user"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

describe("deleteUser", () => {
  it("deletes a user when the caller is an admin", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    vi.spyOn(auth.api, "removeUser").mockResolvedValue({ success: true })

    await expect(executeMutation({ options: deleteUserMutation, variables: { userId: TARGET_USER_ID } })).resolves.toMatchObject({
      success: true,
    })
  })
})
