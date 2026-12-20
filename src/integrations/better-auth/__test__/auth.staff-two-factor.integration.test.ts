import { eq } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { browserHeaders, findUser, promoteToAdmin, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { user } from "~/src/modules/user/user.schema"

const setCookies = (headers: Headers): string =>
  headers
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1).join(""))
    .filter((cookie) => !cookie.endsWith("="))
    .join("; ")

const makeEditor = async (userId: string): Promise<void> => {
  await db.update(user).set({ role: ROLE_CODES.EDITOR }).where(eq(user.id, userId))
}

describe("two-factor authentication for Better Auth's admin endpoints", () => {
  it("refuses an admin without two-factor authentication and changes nothing", async () => {
    const admin = await signUpAndVerify()
    await promoteToAdmin({ twoFactorEnabled: false, userId: admin.userId })
    const target = await signUpAndVerify()

    await expect(auth.api.banUser({ body: { userId: target.userId }, headers: admin.headers })).rejects.toMatchObject({
      body: { code: ERROR_CODES.TWO_FACTOR_REQUIRED },
    })
    await expect(findUser(target.account.email)).resolves.toMatchObject({ banned: false })
  })

  it("lets an admin with two-factor authentication through", async () => {
    const admin = await signUpAndVerify()
    await promoteToAdmin({ userId: admin.userId })
    const target = await signUpAndVerify()

    await auth.api.banUser({ body: { userId: target.userId }, headers: admin.headers })

    await expect(findUser(target.account.email)).resolves.toMatchObject({ banned: true })
  })

  it("leaves a customer to the admin plugin's own refusal", async () => {
    const customer = await signUpAndVerify()
    const target = await signUpAndVerify()

    await expect(auth.api.banUser({ body: { userId: target.userId }, headers: customer.headers })).rejects.toMatchObject({
      body: { code: "YOU_ARE_NOT_ALLOWED_TO_BAN_USERS" },
    })
  })

  it("leaves a request without a session to the admin plugin", async () => {
    const target = await signUpAndVerify()

    await expect(auth.api.banUser({ body: { userId: target.userId }, headers: browserHeaders() })).rejects.toMatchObject({
      statusCode: HTTP_STATUS.UNAUTHORIZED,
    })
  })

  it("lets an admin stop impersonating a user who became an editor without two-factor authentication meanwhile", async () => {
    const admin = await signUpAndVerify()
    await promoteToAdmin({ userId: admin.userId })
    const editor = await signUpAndVerify()

    const { headers: impersonation } = await auth.api.impersonateUser({
      body: { userId: editor.userId },
      headers: admin.headers,
      returnHeaders: true,
    })
    await makeEditor(editor.userId)
    const asEditor = browserHeaders({ cookie: setCookies(impersonation) })

    await expect(auth.api.getSession({ headers: asEditor })).resolves.toMatchObject({ user: { id: editor.userId } })
    await expect(auth.api.stopImpersonating({ headers: asEditor })).resolves.toMatchObject({ user: { id: admin.userId } })
  })
})
