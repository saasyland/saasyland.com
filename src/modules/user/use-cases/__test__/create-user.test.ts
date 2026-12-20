import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { createAuthUserMutationResult } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { createUserMutation } from "~/src/modules/user/use-cases/create-user"

const HEADERS = new Headers()

afterEach(() => {
  vi.restoreAllMocks()
})

describe("create-user", () => {
  it("creates a user when the caller is an admin, and answers with their id and name", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.ADMIN })
    const mutationResult = createAuthUserMutationResult()
    const createUser = vi.spyOn(auth.api, "createUser").mockResolvedValue(mutationResult)

    await expect(
      executeMutation({
        options: createUserMutation,
        variables: {
          email: "new@example.com",
          name: "New User",
          password: "Password1234!",
          role: ROLE_CODES.CUSTOMER,
        },
      }),
    ).resolves.toStrictEqual({ id: mutationResult.user.id, name: mutationResult.user.name })

    expect(createUser).toHaveBeenCalledWith({
      body: {
        email: "new@example.com",
        name: "New User",
        password: "Password1234!",
        role: ROLE_CODES.CUSTOMER,
      },
      headers: HEADERS,
    })
  })

  it("returns a domain error when the caller is not an admin", async () => {
    expect.hasAssertions()
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(
      executeMutation({
        options: createUserMutation,
        variables: {
          email: "new@example.com",
          name: "New User",
          password: "Password1234!",
          role: ROLE_CODES.CUSTOMER,
        },
      }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
