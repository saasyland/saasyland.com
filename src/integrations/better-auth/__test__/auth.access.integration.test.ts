import { describe, expect, it } from "vite-plus/test"

import { findUser, signUpAndVerify, signedInAdmin } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

describe("auth.access integration", () => {
  it("assigns the customer role by default after verification", async () => {
    const { headers } = await signUpAndVerify()

    const session = await auth.api.getSession({ headers })

    expect(session?.user.role).toBe(AUTH.DEFAULT_ROLE)
  })

  it("allows admins to manage settings through Better Auth permission checks", async () => {
    const { headers } = await signedInAdmin()

    const permission = await auth.api.userHasPermission({
      body: { permissions: { settings: ["manage"] }, role: AUTH.ROLE.ADMIN },
      headers,
    })

    expect(permission.success).toBe(true)
  })

  it("denies customers settings management through Better Auth permission checks", async () => {
    const { headers } = await signUpAndVerify()

    const permission = await auth.api.userHasPermission({
      body: { permissions: { settings: ["manage"] }, role: AUTH.ROLE.CUSTOMER },
      headers,
    })

    expect(permission.success).toBe(false)
  })

  it("lets admins change another user's role", async () => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()

    await auth.api.setRole({ body: { role: AUTH.ROLE.ADMIN, userId: target.userId }, headers: admin.headers })

    await expect(findUser(target.account.email)).resolves.toMatchObject({ role: AUTH.ROLE.ADMIN })
  })

  it("refuses a role change requested by a customer", async () => {
    const customer = await signUpAndVerify()
    const target = await signUpAndVerify()

    await expect(auth.api.setRole({ body: { role: AUTH.ROLE.ADMIN, userId: target.userId }, headers: customer.headers })).rejects.toThrow(
      ERROR_CODES.YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE.message,
    )
    await expect(findUser(target.account.email)).resolves.toMatchObject({ role: AUTH.DEFAULT_ROLE })
  })
})
