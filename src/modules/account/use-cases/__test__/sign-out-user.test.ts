import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { signOutUserMutation } from "~/src/modules/account/use-cases/sign-out-user"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("sign-out-user", () => {
  it("signs out the current user", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.CUSTOMER })
    vi.spyOn(auth.api, "signOut").mockResolvedValue({ redirect: undefined, success: true, url: undefined })

    await expect(executeMutation({ options: signOutUserMutation, variables: undefined })).resolves.toMatchObject({ success: true })
  })
})
