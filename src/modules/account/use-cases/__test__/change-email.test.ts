import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { changeEmailMutation } from "~/src/modules/account/use-cases/change-email"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const CHANGE_EMAIL = { callbackURL: "/pl-PL/app", newEmail: "ada@example.com" }

describe("changeEmail", () => {
  it("changes the signed-in admin email and returns them to the page they started on", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const changeEmail = vi.spyOn(auth.api, "changeEmail").mockResolvedValue({ status: true })

    await expect(executeMutation({ options: changeEmailMutation, variables: CHANGE_EMAIL })).resolves.toMatchObject({ status: true })
    expect(changeEmail).toHaveBeenCalledWith({ body: CHANGE_EMAIL, headers: getRequest().headers })
  })

  it("returns a domain error when the caller is signed out", async () => {
    signOut()

    await expect(executeMutation({ options: changeEmailMutation, variables: CHANGE_EMAIL })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
  })
})
