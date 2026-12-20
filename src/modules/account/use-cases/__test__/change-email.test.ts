import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { changeEmailMutation } from "~/src/modules/account/use-cases/change-email"

const HEADERS = new Headers()
const CHANGE_EMAIL = { callbackURL: "/pl-PL/app", newEmail: "ada@example.com" }

afterEach(() => {
  vi.restoreAllMocks()
})

describe("change-email", () => {
  it("changes the signed-in admin email and returns them to the page they started on", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    const changeEmail = vi.spyOn(auth.api, "changeEmail").mockResolvedValue({ status: true })

    await expect(executeMutation({ options: changeEmailMutation, variables: CHANGE_EMAIL })).resolves.toMatchObject({ status: true })
    expect(changeEmail).toHaveBeenCalledWith({ body: CHANGE_EMAIL, headers: HEADERS })
  })

  it("returns a domain error when the caller is signed out", async () => {
    expect.hasAssertions()
    signOut()

    await expect(executeMutation({ options: changeEmailMutation, variables: CHANGE_EMAIL })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
