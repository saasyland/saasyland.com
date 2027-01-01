import { env } from "cloudflare:workers"

import { symmetricEncrypt } from "better-auth/crypto"
import { describe, expect, it } from "vite-plus/test"

import { openBrowser } from "~/src/integrations/better-auth/__test__/fixtures/auth.browser.fixture"
import { promoteToAdmin, signIn, signUpAndVerify, signedInAdmin } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { changePasswordMutation } from "~/src/modules/account/use-cases/change-password"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import { verifyBackupCodeMutation } from "~/src/modules/two-factor/use-cases/verify-backup-code"
import { verifyTotpMutation } from "~/src/modules/two-factor/use-cases/verify-totp"
import { impersonateUserMutation } from "~/src/modules/user/use-cases/impersonate-user"

import { executeMutation } from "~/src/lib/testing/lib/query"

import { TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"
import { totpCode } from "~/e2e/fixtures/totp"

const BACKUP_CODE = "abcde-12345"
const NEW_PASSWORD = "UpdatedSecret1!"

const sessionOf = ({ headers }: ReturnType<typeof openBrowser>) => auth.api.getSession({ headers, query: { disableCookieCache: true } })

const challengedBrowser = async () => {
  const { account, userId } = await signUpAndVerify()
  const { secret } = await encryptedTestTwoFactor(env.AUTH_SECRET)
  const backupCodes = await symmetricEncrypt({ data: JSON.stringify([BACKUP_CODE]), key: env.AUTH_SECRET })
  await db.insert(twoFactor).values({ backupCodes, id: crypto.randomUUID(), secret, userId })
  await promoteToAdmin({ userId })

  return { browser: openBrowser(await signIn(account)), userId }
}

describe("actions that open a session", () => {
  it("signs the admin in as the user with cookies alone", async () => {
    const target = await signUpAndVerify()
    const admin = await signedInAdmin()
    const browser = openBrowser(admin.headers)

    await executeMutation({ options: impersonateUserMutation, variables: { userId: target.userId } })

    await expect(sessionOf(browser)).resolves.toMatchObject({
      session: { impersonatedBy: admin.userId },
      user: { id: target.userId },
    })
  })

  it("keeps the browser that changed the password signed in with cookies alone", async () => {
    const { account, headers, userId } = await signUpAndVerify()
    const browser = openBrowser(headers)

    await executeMutation({ options: changePasswordMutation, variables: { currentPassword: account.password, newPassword: NEW_PASSWORD } })

    await expect(sessionOf(browser)).resolves.toMatchObject({ user: { id: userId } })
  })

  it("signs in with cookies alone after a code from the authenticator app", async () => {
    const { browser, userId } = await challengedBrowser()

    await executeMutation({ options: verifyTotpMutation, variables: { code: totpCode({ secret: TEST_TWO_FACTOR_SECRET }) } })

    await expect(sessionOf(browser)).resolves.toMatchObject({ user: { id: userId } })
  })

  it("signs in with cookies alone after a backup code", async () => {
    const { browser, userId } = await challengedBrowser()

    await executeMutation({ options: verifyBackupCodeMutation, variables: { code: BACKUP_CODE } })

    await expect(sessionOf(browser)).resolves.toMatchObject({ user: { id: userId } })
  })
})
