import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { changeNameMutation } from "~/src/modules/account/use-cases/change-name"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

describe("changeName", () => {
  it("updates the signed-in admin profile", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    vi.spyOn(auth.api, "updateUser").mockResolvedValue({ status: true })

    await expect(executeMutation({ options: changeNameMutation, variables: { name: "Ada" } })).resolves.toMatchObject({ status: true })
  })

  it("returns a domain error when the caller is not signed in", async () => {
    signOut()

    await expect(executeMutation({ options: changeNameMutation, variables: { name: "Ada" } })).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED.code,
    )
  })
})
