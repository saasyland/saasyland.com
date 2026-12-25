import { eq } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import {
  AUTH_TEST_PASSWORD,
  createTestAccount,
  postJson,
  promoteToAdmin,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

const CREATE_USER = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_CREATE_USER}`
const UNKNOWN_ROLE = "owner"
const SEVERAL_ROLES = [ROLE_CODES.ADMIN, ROLE_CODES.CUSTOMER]

describe("a user an admin creates", () => {
  it.each([
    { role: UNKNOWN_ROLE },
    { role: SEVERAL_ROLES },
    { data: { role: UNKNOWN_ROLE } },
    { data: { role: SEVERAL_ROLES } },
    { data: { twoFactorEnabled: true } },
  ])("has one of the site's roles and turns two-factor authentication on themselves, so create-user refuses %j", async (refused) => {
    const admin = await signUpAndVerify()
    await promoteToAdmin({ userId: admin.userId })
    const { email, name } = createTestAccount()
    const cookie = present(admin.headers.get("cookie"))

    const response = await auth.handler(
      postJson({
        body: { email, name, password: AUTH_TEST_PASSWORD, ...refused },
        browser: { cookie },
        pathname: CREATE_USER,
      }),
    )

    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toMatchObject({ code: "VALIDATION_ERROR" })
    await expect(db.$count(user, eq(user.email, email))).resolves.toBe(0)
  })
})
