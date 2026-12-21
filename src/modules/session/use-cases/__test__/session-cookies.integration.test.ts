import { env } from "cloudflare:workers"

import { getRequest, setCookie } from "@tanstack/react-start/server"
import { symmetricEncrypt } from "better-auth/crypto"
import { describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"

import { browserHeaders, promoteToAdmin, signIn, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { changePasswordMutation } from "~/src/modules/account/use-cases/change-password"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import { verifyBackupCodeMutation } from "~/src/modules/two-factor/use-cases/verify-backup-code"
import { verifyTotpMutation } from "~/src/modules/two-factor/use-cases/verify-totp"
import { impersonateUserMutation } from "~/src/modules/user/use-cases/impersonate-user"

import { TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"
import { totpCode } from "~/e2e/fixtures/totp"

const BACKUP_CODE = "abcde-12345"
const NEW_PASSWORD = "UpdatedSecret1!"

vi.mock(import("@tanstack/react-start/server"), async (importOriginal) => ({
  ...(await importOriginal()),
  getRequest: vi.fn<() => Request>(() => new Request("http://127.0.0.1:3000/")),
  setCookie: vi.fn<typeof setCookie>(),
}))

const browse = (headers: Headers): void => {
  vi.mocked(getRequest).mockReturnValue(new Request(`${TEST_APP_URL}/_serverFn`, { headers }))
  vi.mocked(setCookie).mockClear()
}

const sessionOfCookies = () => {
  const cookie = vi
    .mocked(setCookie)
    .mock.calls.map(([name, value]) => `${name}=${value}`)
    .join("; ")

  return auth.api.getSession({ headers: browserHeaders({ cookie }), query: { disableCookieCache: true } })
}

const challengedBrowser = async () => {
  const { account, userId } = await signUpAndVerify()
  const { secret } = await encryptedTestTwoFactor(env.AUTH_SECRET)
  const backupCodes = await symmetricEncrypt({ data: JSON.stringify([BACKUP_CODE]), key: env.AUTH_SECRET })
  await db.insert(twoFactor).values({ backupCodes, id: crypto.randomUUID(), secret, userId })
  await promoteToAdmin({ userId })
  browse(await signIn(account))

  return { userId }
}

describe("server functions that open a session", () => {
  it("signs the admin in as the user with cookies alone", async () => {
    const target = await signUpAndVerify()
    const admin = await signUpAndVerify()
    await promoteToAdmin({ userId: admin.userId })
    browse(admin.headers)

    await expect(executeMutation({ options: impersonateUserMutation, variables: { userId: target.userId } })).resolves.toBeUndefined()

    await expect(sessionOfCookies()).resolves.toMatchObject({
      session: { impersonatedBy: admin.userId },
      user: { id: target.userId },
    })
  })

  it("keeps the browser that changed the password signed in with cookies alone", async () => {
    const { account, headers, userId } = await signUpAndVerify()
    browse(headers)

    await expect(
      executeMutation({ options: changePasswordMutation, variables: { currentPassword: account.password, newPassword: NEW_PASSWORD } }),
    ).resolves.toBeUndefined()

    await expect(sessionOfCookies()).resolves.toMatchObject({ user: { id: userId } })
  })

  it("signs in with cookies alone after a code from the authenticator app", async () => {
    const { userId } = await challengedBrowser()

    await expect(
      executeMutation({ options: verifyTotpMutation, variables: { code: totpCode({ secret: TEST_TWO_FACTOR_SECRET }) } }),
    ).resolves.toBeUndefined()

    await expect(sessionOfCookies()).resolves.toMatchObject({ user: { id: userId } })
  })

  it("signs in with cookies alone after a backup code", async () => {
    const { userId } = await challengedBrowser()

    await expect(executeMutation({ options: verifyBackupCodeMutation, variables: { code: BACKUP_CODE } })).resolves.toBeUndefined()

    await expect(sessionOfCookies()).resolves.toMatchObject({ user: { id: userId } })
  })
})
