import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { changeNameMutation } from "~/src/modules/account/use-cases/change-name"

afterEach(() => {
  vi.restoreAllMocks()
})

describe("change-name", () => {
  it("updates the signed-in admin profile", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    vi.spyOn(auth.api, "updateUser").mockResolvedValue({ status: true })

    await expect(executeMutation({ options: changeNameMutation, variables: { name: "Ada" } })).resolves.toMatchObject({ status: true })
  })

  it("returns a domain error when the caller is not signed in", async () => {
    expect.hasAssertions()
    signOut()

    await expect(executeMutation({ options: changeNameMutation, variables: { name: "Ada" } })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
