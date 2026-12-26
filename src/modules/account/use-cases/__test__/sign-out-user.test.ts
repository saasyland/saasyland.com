import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { signOutUserMutation } from "~/src/modules/account/use-cases/sign-out-user"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("sign-out-user", () => {
  it("signs out the current user", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER })
    vi.spyOn(auth.api, "signOut").mockResolvedValue({ redirect: undefined, success: true, url: undefined })

    await expect(executeMutation({ options: signOutUserMutation, variables: undefined })).resolves.toMatchObject({ success: true })
  })
})
