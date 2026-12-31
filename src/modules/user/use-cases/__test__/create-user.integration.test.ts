import { eq } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import {
  AUTH_TEST_PASSWORD,
  createTestAccount,
  postJson,
  signedInAdmin,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

const CREATE_USER = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_CREATE_USER}`
const UNKNOWN_ROLE = "owner"
const SEVERAL_ROLES = [AUTH.ROLE.ADMIN, AUTH.ROLE.CUSTOMER]

describe("a user an admin creates", () => {
  it.each([
    { role: UNKNOWN_ROLE },
    { role: SEVERAL_ROLES },
    { data: { role: UNKNOWN_ROLE } },
    { data: { role: SEVERAL_ROLES } },
    { data: { twoFactorEnabled: true } },
  ])("has one of the site's roles and turns two-factor authentication on themselves, so create-user refuses %j", async (refused) => {
    const { cookie } = await signedInAdmin()
    const { email, name } = createTestAccount()

    const response = await auth.handler(
      postJson({
        body: { email, name, password: AUTH_TEST_PASSWORD, ...refused },
        browser: { cookie },
        pathname: CREATE_USER,
      }),
    )

    expect(response.status).toBe(HTTP.STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toMatchObject({ code: ERROR_CODES.VALIDATION_ERROR.code })
    await expect(db.$count(user, eq(user.email, email))).resolves.toBe(0)
  })
})
