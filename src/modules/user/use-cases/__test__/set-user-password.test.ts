import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { setUserPasswordMutation } from "~/src/modules/user/use-cases/set-user-password"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"

const RESET = { newPassword: "SecretPass1!", userId: TARGET_USER_ID }

describe("setUserPassword", () => {
  it("sets a user password when the caller is an admin", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    vi.spyOn(auth.api, "setUserPassword").mockResolvedValue({ status: true })

    await expect(executeMutation({ options: setUserPasswordMutation, variables: RESET })).resolves.toMatchObject({ status: true })
  })

  it("limits how often one address sets passwords", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const setUserPassword = vi.spyOn(auth.api, "setUserPassword").mockResolvedValue({ status: true })
    vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/", { headers: { [HTTP.HEADER.IP_ADDRESS]: "203.0.113.77" } }))
    await Array.fromAsync({ length: RATE_LIMIT.LIMITS.SENSITIVE.max }, () =>
      executeMutation({ options: setUserPasswordMutation, variables: RESET }),
    )

    await expect(executeMutation({ options: setUserPasswordMutation, variables: RESET })).rejects.toThrow(
      ERROR_CODES.TOO_MANY_REQUESTS.code,
    )
    expect(setUserPassword).toHaveBeenCalledTimes(RATE_LIMIT.LIMITS.SENSITIVE.max)
  })
})
