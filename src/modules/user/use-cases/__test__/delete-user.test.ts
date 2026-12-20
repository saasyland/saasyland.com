import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { deleteUserMutation } from "~/src/modules/user/use-cases/delete-user"

const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("delete-user", () => {
  it("deletes a user when the caller is an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    vi.spyOn(auth.api, "removeUser").mockResolvedValue({ success: true })

    await expect(executeMutation({ options: deleteUserMutation, variables: { userId: TARGET_USER_ID } })).resolves.toMatchObject({
      success: true,
    })
  })
})
