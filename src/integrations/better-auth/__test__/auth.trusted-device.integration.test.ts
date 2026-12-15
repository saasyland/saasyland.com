import { env } from "cloudflare:workers"

import { eq } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { createTestAccount, postJson, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { TRUSTED_DEVICE, TRUSTED_DEVICE_SECONDS } from "~/src/integrations/better-auth/auth.constants"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import { user } from "~/src/modules/user/user.schema"

import { TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"
import { totpCode } from "~/e2e/fixtures/totp"
import { ROUTES } from "~/src/routes"

const SIGN_IN = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`
const VERIFY_TOTP = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.TWO_FACTOR_BASE}verify-totp`

const cookiePairs = (headers: Headers): string[] =>
  headers
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1).join(""))
    .filter((cookie) => !cookie.endsWith("="))

const trustedDeviceCookie = (headers: Headers): string =>
  cookiePairs(headers)
    .filter((cookie) => cookie.includes(`.${TRUSTED_DEVICE.COOKIE}=`))
    .join("; ")

const withTwoFactor = async () => {
  const account = await signUpAndVerify()
  const { backupCodes, secret } = await encryptedTestTwoFactor(env.AUTH_SECRET)
  await db.insert(twoFactor).values({ backupCodes, id: crypto.randomUUID(), secret, userId: account.userId })
  await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, account.userId))
  return account
}

const signInWithPassword = (email: string, password: string, cookie = "") =>
  auth.handler(postJson(SIGN_IN, { email, password }, { cookie }))

const signInWithCode = async (email: string, password: string, trustDevice: boolean) => {
  const challenged = await signInWithPassword(email, password)
  return auth.handler(
    postJson(VERIFY_TOTP, { code: totpCode(TEST_TWO_FACTOR_SECRET), trustDevice }, { cookie: cookiePairs(challenged.headers).join("; ") }),
  )
}

describe("trusting a device after a two-factor sign-in", () => {
  it("lets a customer who ticked it sign in on that browser with the password alone, for the days it states", async () => {
    const { account } = await withTwoFactor()

    const verified = await signInWithCode(account.email, account.password, true)
    const trusted = trustedDeviceCookie(verified.headers)
    const next = await signInWithPassword(account.email, account.password, trusted)

    expect(verified.headers.getSetCookie().find((cookie) => cookie.includes(`.${TRUSTED_DEVICE.COOKIE}=`))).toContain(
      `Max-Age=${String(TRUSTED_DEVICE_SECONDS)}`,
    )
    expect(next.status).toBe(HTTP_STATUS.OK)
    await expect(next.json()).resolves.not.toHaveProperty("twoFactorRedirect")
  })

  it("asks a customer who left it unticked for the code at the next sign-in", async () => {
    const { account } = await withTwoFactor()

    const verified = await signInWithCode(account.email, account.password, false)
    const next = await signInWithPassword(account.email, account.password, cookiePairs(verified.headers).join("; "))

    expect(trustedDeviceCookie(verified.headers)).toBe("")
    await expect(next.json()).resolves.toMatchObject({ twoFactorRedirect: true })
  })

  it.each([ROLE_CODES.ADMIN, ROLE_CODES.EDITOR])(
    "never spares a member of staff with the %s role the code, even on a browser trusted before, and forgets that trust",
    async (role) => {
      const { account, userId } = await withTwoFactor()
      const verified = await signInWithCode(account.email, account.password, true)
      const trusted = trustedDeviceCookie(verified.headers)
      await db.update(user).set({ role }).where(eq(user.id, userId))

      const elsewhere = await signInWithPassword(account.email, account.password)
      const asStaff = await signInWithPassword(account.email, account.password, trusted)
      await db.update(user).set({ role: ROLE_CODES.CUSTOMER }).where(eq(user.id, userId))
      const afterwards = await signInWithPassword(account.email, account.password, trusted)

      await expect(elsewhere.json()).resolves.toMatchObject({ twoFactorRedirect: true })
      await expect(asStaff.json()).resolves.toMatchObject({ twoFactorRedirect: true })
      await expect(afterwards.json()).resolves.toMatchObject({ twoFactorRedirect: true })
    },
  )

  it("leaves a sign-in with an unknown address or no address to Better Auth, which refuses it", async () => {
    const { email, password } = createTestAccount()

    const unknown = await signInWithPassword(email, password)
    const withoutAddress = await auth.handler(postJson(SIGN_IN, { password }))

    expect(unknown.status).toBe(HTTP_STATUS.UNAUTHORIZED)
    expect(withoutAddress.status).toBe(HTTP_STATUS.BAD_REQUEST)
  })
})
