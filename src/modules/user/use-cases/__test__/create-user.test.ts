import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { createUserMutation } from "~/src/modules/user/use-cases/create-user"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

describe("createUser", () => {
  it("creates a user when the caller is an admin, and answers with their id and name", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const mutationResult = createAuthUserMutationResult()
    const createUser = vi.spyOn(auth.api, "createUser").mockResolvedValue(mutationResult)

    await expect(
      executeMutation({
        options: createUserMutation,
        variables: {
          email: "new@example.com",
          name: "New User",
          password: "Password1234!",
          role: AUTH.ROLE.CUSTOMER,
        },
      }),
    ).resolves.toStrictEqual({ id: mutationResult.user.id, name: mutationResult.user.name })

    expect(createUser).toHaveBeenCalledWith({
      body: {
        email: "new@example.com",
        name: "New User",
        password: "Password1234!",
        role: AUTH.ROLE.CUSTOMER,
      },
      headers: getRequest().headers,
    })
  })

  it("returns a domain error when the caller is not an admin", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(
      executeMutation({
        options: createUserMutation,
        variables: {
          email: "new@example.com",
          name: "New User",
          password: "Password1234!",
          role: AUTH.ROLE.CUSTOMER,
        },
      }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})
