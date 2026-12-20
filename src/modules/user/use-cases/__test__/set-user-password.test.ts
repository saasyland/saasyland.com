import { getRequest } from "@tanstack/react-start/server"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { setUserPasswordMutation } from "~/src/modules/user/use-cases/set-user-password"

const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

const RESET = { newPassword: "SecretPass1!", userId: TARGET_USER_ID }

afterEach(() => {
  vi.restoreAllMocks()
})

describe("set-user-password", () => {
  it("sets a user password when the caller is an admin", async () => {
    signInAs({ role: ROLE_CODES.ADMIN })
    vi.spyOn(auth.api, "setUserPassword").mockResolvedValue({ status: true })

    await expect(executeMutation({ options: setUserPasswordMutation, variables: RESET })).resolves.toMatchObject({ status: true })
  })

  it("limits how often one address sets passwords", async () => {
    signInAs({ role: ROLE_CODES.ADMIN })
    const setUserPassword = vi.spyOn(auth.api, "setUserPassword").mockResolvedValue({ status: true })
    vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/", { headers: { [IP_ADDRESS_HEADER]: "203.0.113.77" } }))
    for (let count = 0; count < RATE_LIMITS.SENSITIVE.max; count++) {
      await executeMutation({ options: setUserPasswordMutation, variables: RESET })
    }

    await expect(executeMutation({ options: setUserPasswordMutation, variables: RESET })).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS)
    expect(setUserPassword).toHaveBeenCalledTimes(RATE_LIMITS.SENSITIVE.max)
  })
})
