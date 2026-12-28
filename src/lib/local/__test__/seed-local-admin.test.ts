import { verifyPassword } from "better-auth/crypto"
import { eq } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { account } from "~/src/modules/account/account.schema"
import { USER } from "~/src/modules/user/user.constants"
import { user } from "~/src/modules/user/user.schema"

import { seedLocalAdmin } from "~/src/lib/local/seed-local-admin"

const EXISTING_ID = "01960000-0000-7000-8000-0000000000a1"
const CHOSEN_PASSWORD = "chosen-local-password"
const OLD_HASH = "old-hash"

const admins = () =>
  db.select({ emailVerified: user.emailVerified, id: user.id, role: user.role }).from(user).where(eq(user.email, USER.LOCAL_ADMIN.EMAIL))

const credentials = () => db.select({ providerId: account.providerId, userId: account.userId }).from(account)

const signsInWith = async (password: string): Promise<boolean> => {
  const [credential] = await db.select({ password: account.password }).from(account)

  return verifyPassword({ hash: credential?.password ?? "", password })
}

afterEach(async () => {
  await db.delete(account)
  await db.delete(user)
})

describe(seedLocalAdmin, () => {
  it("creates a verified admin with one password account, signing in with the default password", async () => {
    vi.stubEnv(USER.LOCAL_ADMIN.PASSWORD_VARIABLE, undefined)

    await expect(seedLocalAdmin()).resolves.toBe(
      `Admin: ${USER.LOCAL_ADMIN.EMAIL}, signs in with the default password ${USER.LOCAL_ADMIN.DEFAULT_PASSWORD}`,
    )

    await seedLocalAdmin()

    const [admin] = await admins()

    expect(admin).toMatchObject({ emailVerified: true, role: AUTH.ROLE.ADMIN })
    await expect(credentials()).resolves.toStrictEqual([{ providerId: AUTH.PROVIDER.CREDENTIAL, userId: admin?.id }])
    await expect(signsInWith(USER.LOCAL_ADMIN.DEFAULT_PASSWORD)).resolves.toBe(true)
  })

  it("promotes an existing user to a verified admin and replaces their password with the one in its variable", async () => {
    await db.insert(user).values({ email: USER.LOCAL_ADMIN.EMAIL, id: EXISTING_ID, name: "Existing", role: AUTH.ROLE.CUSTOMER })
    await db
      .insert(account)
      .values({ accountId: EXISTING_ID, id: EXISTING_ID, password: OLD_HASH, providerId: AUTH.PROVIDER.CREDENTIAL, userId: EXISTING_ID })
    vi.stubEnv(USER.LOCAL_ADMIN.PASSWORD_VARIABLE, CHOSEN_PASSWORD)

    await expect(seedLocalAdmin()).resolves.toBe(`Admin: ${USER.LOCAL_ADMIN.EMAIL}, signs in with ${USER.LOCAL_ADMIN.PASSWORD_VARIABLE}`)
    await expect(admins()).resolves.toStrictEqual([{ emailVerified: true, id: EXISTING_ID, role: AUTH.ROLE.ADMIN }])
    await expect(credentials()).resolves.toStrictEqual([{ providerId: AUTH.PROVIDER.CREDENTIAL, userId: EXISTING_ID }])
    await expect(signsInWith(CHOSEN_PASSWORD)).resolves.toBe(true)
  })

  it("refuses a password in its variable that is too short for sign-in", async () => {
    vi.stubEnv(USER.LOCAL_ADMIN.PASSWORD_VARIABLE, "short")

    await expect(seedLocalAdmin()).rejects.toThrow("passwordMinLength")
  })
})
