import { eq } from "drizzle-orm"
import { assert, describe, expect, it, vi } from "vite-plus/test"

import { openBrowser } from "~/src/integrations/better-auth/__test__/fixtures/auth.browser.fixture"
import {
  AUTH_TEST_PASSWORD,
  browserHeaders,
  emailToken,
  findUser,
  resetToken,
  sessionCookie,
  signIn,
  signInUnconfirmed,
  signUpAndVerify,
  turnOnTwoFactor,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { authClient } from "~/src/integrations/better-auth/auth.browser"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME } from "~/src/modules/_core/constants/time"
import { account } from "~/src/modules/account/account.schema"
import { changeEmailMutation } from "~/src/modules/account/use-cases/change-email"
import { changeNameMutation } from "~/src/modules/account/use-cases/change-name"
import { changePasswordMutation } from "~/src/modules/account/use-cases/change-password"
import { signOutUserMutation } from "~/src/modules/account/use-cases/sign-out-user"
import { signUpWithPasswordMutation } from "~/src/modules/account/use-cases/sign-up-with-password"
import { unlinkAccountMutation } from "~/src/modules/account/use-cases/unlink-account"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { session } from "~/src/modules/session/session.schema"
import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import { disableTwoFactorMutation } from "~/src/modules/two-factor/use-cases/disable-two-factor"
import { enableTwoFactorMutation } from "~/src/modules/two-factor/use-cases/enable-two-factor"
import { generateBackupCodesMutation } from "~/src/modules/two-factor/use-cases/generate-backup-codes"
import { verifyBackupCodeMutation } from "~/src/modules/two-factor/use-cases/verify-backup-code"
import { verifyTotpMutation } from "~/src/modules/two-factor/use-cases/verify-totp"
import { confirmAccountDeletionMutation } from "~/src/modules/user/use-cases/confirm-account-deletion"
import { requestAccountDeletionMutation } from "~/src/modules/user/use-cases/request-account-deletion"
import { updatePreferencesMutation } from "~/src/modules/user/use-cases/update-preferences"
import { user } from "~/src/modules/user/user.schema"
import { requestPasswordResetMutation } from "~/src/modules/verification/use-cases/request-password-reset"
import { resetPasswordMutation } from "~/src/modules/verification/use-cases/reset-password"
import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"

import { present } from "~/src/lib/testing/lib/present"
import { executeMutation } from "~/src/lib/testing/lib/query"
import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { TEST_BACKUP_CODES, TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { totpCode } from "~/e2e/fixtures/totp"
import { ROUTES } from "~/src/routes"

const LIBRARY_BACKUP_CODES = 10
const LIBRARY_LIMIT = 100
const NEW_EMAIL = "new-address@example.test"
const NEW_NAME = "Renamed User"
const NEW_PASSWORD = "AnotherSecretPass1!"
const NEW_TIMEZONE = "Asia/Tokyo"
const LINKED_ID = "01900000-0000-7000-8000-0000000000a1"
const OUTSIDE_THE_SITE = "https://example.test/app"
const [BACKUP_CODE] = TEST_BACKUP_CODES

const emailsTo = async (recipient: string): Promise<number> => {
  await flushWaitUntil()

  return getSentEmails(recipient).length
}

const canSignIn = async (credentials: Parameters<typeof signIn>[0]): Promise<boolean> => {
  const [answer] = await Promise.allSettled([signIn(credentials)])

  return answer.status === "fulfilled"
}

const openAccount = async () => {
  const opened = await signUpAndVerify()
  openBrowser(opened.headers)

  return opened
}

const openAccountWithTwoFactor = async () => {
  const opened = await openAccount()
  await turnOnTwoFactor(opened.userId)

  return opened
}

const waitForTwoFactorCode = async () => {
  const opened = await openAccountWithTwoFactor()
  const { headers } = await auth.api.signInEmail({ body: opened.account, headers: browserHeaders(), returnHeaders: true })
  openBrowser(browserHeaders({ cookie: sessionCookie({ response: headers }) }))

  return opened
}

const openWithoutSession = (): void => {
  openBrowser(browserHeaders())
}

const CONFIRMED = { password: AUTH_TEST_PASSWORD }

const RULES = [
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "changeEmail",
    runInvalid: () => executeMutation({ options: changeEmailMutation, variables: { callbackURL: OUTSIDE_THE_SITE, newEmail: NEW_EMAIL } }),
  },
  {
    limit: LIBRARY_LIMIT,
    name: "changeName",
    runInvalid: () => executeMutation({ options: changeNameMutation, variables: { name: "" } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "changePassword",

    runInvalid: () =>
      executeMutation({ options: changePasswordMutation, variables: { currentPassword: AUTH_TEST_PASSWORD, newPassword: "short" } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "confirmAccountDeletion",
    runInvalid: () => executeMutation({ options: confirmAccountDeletionMutation, variables: { token: "" } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "disableTwoFactor",
    runInvalid: () => executeMutation({ options: disableTwoFactorMutation, variables: { password: "" } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "enableTwoFactor",
    runInvalid: () => executeMutation({ options: enableTwoFactorMutation, variables: { password: "" } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "generateBackupCodes",
    runInvalid: () => executeMutation({ options: generateBackupCodesMutation, variables: { password: "" } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "requestAccountDeletion",
    runInvalid: () => executeMutation({ options: requestAccountDeletionMutation, variables: { callbackURL: OUTSIDE_THE_SITE } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "requestPasswordReset",

    runInvalid: () =>
      executeMutation({ options: requestPasswordResetMutation, variables: { email: NEW_EMAIL, redirectTo: OUTSIDE_THE_SITE } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.TOKEN.max,
    name: "resetPassword",
    runInvalid: () => executeMutation({ options: resetPasswordMutation, variables: { password: "short", token: "any-token" } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "sendVerificationEmail",

    runInvalid: () =>
      executeMutation({ options: sendVerificationEmailMutation, variables: { callbackURL: OUTSIDE_THE_SITE, email: NEW_EMAIL } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "signUpWithPassword",

    runInvalid: () =>
      executeMutation({ options: signUpWithPasswordMutation, variables: { email: NEW_EMAIL, name: NEW_NAME, password: "short" } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "unlinkAccount",
    runInvalid: () => executeMutation({ options: unlinkAccountMutation, variables: { accountId: "" } }),
  },
  {
    limit: LIBRARY_LIMIT,
    name: "updatePreferences",
    runInvalid: () => authClient.$fetch(ROUTES.API.AUTH.UPDATE_USER, { body: { timezone: "Mars/Olympus_Mons" }, method: HTTP.METHOD.POST }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "verifyBackupCode",
    runInvalid: () => executeMutation({ options: verifyBackupCodeMutation, variables: { code: "short" } }),
  },
  {
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "verifyTotp",
    runInvalid: () => executeMutation({ options: verifyTotpMutation, variables: { code: "12345" } }),
  },
]

const NEEDS_A_SESSION = [
  {
    code: ERROR_CODES.UNAUTHORIZED.code,
    name: "changeEmail",

    run: () =>
      executeMutation({ options: changeEmailMutation, variables: { callbackURL: ROUTES.APP.SETTINGS.INDEX, newEmail: NEW_EMAIL } }),
  },
  {
    code: ERROR_CODES.UNAUTHORIZED.code,
    name: "changeName",
    run: () => executeMutation({ options: changeNameMutation, variables: { name: NEW_NAME } }),
  },
  {
    code: ERROR_CODES.UNAUTHORIZED.code,
    name: "changePassword",

    run: () =>
      executeMutation({ options: changePasswordMutation, variables: { currentPassword: AUTH_TEST_PASSWORD, newPassword: NEW_PASSWORD } }),
  },
  {
    code: ERROR_CODES.UNAUTHORIZED.code,
    name: "confirmAccountDeletion",
    run: () => executeMutation({ options: confirmAccountDeletionMutation, variables: { token: "any-token" } }),
  },
  {
    code: ERROR_CODES.UNAUTHORIZED.code,
    name: "disableTwoFactor",
    run: () => executeMutation({ options: disableTwoFactorMutation, variables: CONFIRMED }),
  },
  {
    code: ERROR_CODES.UNAUTHORIZED.code,
    name: "enableTwoFactor",
    run: () => executeMutation({ options: enableTwoFactorMutation, variables: CONFIRMED }),
  },
  {
    code: ERROR_CODES.UNAUTHORIZED.code,
    name: "generateBackupCodes",
    run: () => executeMutation({ options: generateBackupCodesMutation, variables: CONFIRMED }),
  },
  {
    code: ERROR_CODES.UNAUTHORIZED.code,
    name: "requestAccountDeletion",
    run: () => executeMutation({ options: requestAccountDeletionMutation, variables: { callbackURL: ROUTES.APP.SETTINGS.DELETE_ACCOUNT } }),
  },
  {
    code: ERROR_CODES.UNAUTHORIZED.code,
    name: "unlinkAccount",
    run: () => executeMutation({ options: unlinkAccountMutation, variables: { accountId: LINKED_ID } }),
  },
  {
    code: ERROR_CODES.UNAUTHORIZED.code,
    name: "updatePreferences",
    run: () => executeMutation({ options: updatePreferencesMutation, variables: { timezone: NEW_TIMEZONE } }),
  },
  {
    code: ERROR_CODES.INVALID_TWO_FACTOR_COOKIE.code,
    name: "verifyBackupCode",
    run: () => executeMutation({ options: verifyBackupCodeMutation, variables: { code: BACKUP_CODE } }),
  },
  {
    code: ERROR_CODES.INVALID_TWO_FACTOR_COOKIE.code,
    name: "verifyTotp",
    run: () => executeMutation({ options: verifyTotpMutation, variables: { code: totpCode({ secret: TEST_TWO_FACTOR_SECRET }) } }),
  },
]

describe("the rules of an account action through the browser's client", () => {
  it.each(RULES)("refuse input that breaks the form's rules and more than $limit tries of $name", async ({ limit, runInvalid }) => {
    await openAccount()

    const answers = await Array.fromAsync({ length: limit + 1 }, async () => {
      const [answer] = await Promise.allSettled([runInvalid()])

      return answer
    })

    expect(answers).toMatchObject([
      ...Array.from({ length: limit }, () => ({ reason: { message: ERROR_CODES.VALIDATION_ERROR.code } })),
      { reason: { message: ERROR_CODES.TOO_MANY_REQUESTS.code } },
    ])
  })

  it.each(NEEDS_A_SESSION)("refuse $name to a caller without a session", async ({ code, run }) => {
    openWithoutSession()

    await expect(run()).rejects.toThrow(code)
  })
})

describe("an account's own data through the browser's client", () => {
  it("changes the name and the time zone", async () => {
    const { account: mine } = await openAccount()

    await executeMutation({ options: changeNameMutation, variables: { name: NEW_NAME } })
    await executeMutation({ options: updatePreferencesMutation, variables: { timezone: NEW_TIMEZONE } })

    await expect(findUser(mine.email)).resolves.toMatchObject({ name: NEW_NAME, timezone: NEW_TIMEZONE })
  })

  it("asks the current address before it changes the email", async () => {
    const { account: mine } = await openAccount()
    const before = await emailsTo(mine.email)

    await executeMutation({ options: changeEmailMutation, variables: { callbackURL: ROUTES.APP.SETTINGS.INDEX, newEmail: NEW_EMAIL } })

    await expect(emailsTo(mine.email)).resolves.toBe(before + 1)
    await expect(emailsTo(NEW_EMAIL)).resolves.toBe(0)
  })

  it("changes the password and signs out the other browsers", async () => {
    const { account: mine, headers, userId } = await openAccount()
    const elsewhere = await signIn(mine)

    await executeMutation({
      options: changePasswordMutation,
      variables: { currentPassword: mine.password, newPassword: NEW_PASSWORD },
    })

    await expect(db.$count(session, eq(session.userId, userId))).resolves.toBe(1)
    await expect(auth.api.getSession({ headers: elsewhere })).resolves.toBeNull()
    await expect(auth.api.getSession({ headers })).resolves.toBeNull()
    await expect(canSignIn({ email: mine.email, password: NEW_PASSWORD })).resolves.toBe(true)
  })

  it("disconnects a provider", async () => {
    const { userId } = await openAccount()
    await db.insert(account).values({ accountId: "github-account", id: LINKED_ID, providerId: AUTH.PROVIDER.GITHUB, userId })

    await executeMutation({ options: unlinkAccountMutation, variables: { accountId: LINKED_ID } })

    await expect(db.$count(account, eq(account.id, LINKED_ID))).resolves.toBe(0)
  })

  it("deletes the account only with the emailed token", async () => {
    const { account: mine, userId } = await openAccount()

    await executeMutation({
      options: requestAccountDeletionMutation,
      variables: { callbackURL: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, password: mine.password },
    })

    await expect(executeMutation({ options: confirmAccountDeletionMutation, variables: { token: "forged" } })).rejects.toThrow(
      ERROR_CODES.INVALID_TOKEN.code,
    )

    const token = emailToken({ path: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, recipient: mine.email })
    await executeMutation({ options: confirmAccountDeletionMutation, variables: { token } })

    await expect(db.$count(user, eq(user.id, userId))).resolves.toBe(0)
  })
})

describe("signing up, in and out through the browser's client", () => {
  it("creates an account that waits for its confirmation", async () => {
    openWithoutSession()

    await executeMutation({
      options: signUpWithPasswordMutation,
      variables: { email: NEW_EMAIL, name: NEW_NAME, password: NEW_PASSWORD },
    })

    await expect(findUser(NEW_EMAIL)).resolves.toMatchObject({ emailVerified: false, name: NEW_NAME })
    await expect(emailsTo(NEW_EMAIL)).resolves.toBe(1)
  })

  it("sends the confirmation again", async () => {
    const { account: mine } = await signInUnconfirmed()
    openWithoutSession()
    const before = await emailsTo(mine.email)
    vi.setSystemTime(Date.now() + TIME.MILLISECONDS_PER_MINUTE)

    await executeMutation({ options: sendVerificationEmailMutation, variables: { callbackURL: ROUTES.AUTH.CALLBACK, email: mine.email } })

    await expect(emailsTo(mine.email)).resolves.toBe(before + 1)
  })

  it("sets a new password with the emailed token", async () => {
    const { account: mine } = await signUpAndVerify()
    openWithoutSession()

    await executeMutation({
      options: requestPasswordResetMutation,
      variables: { email: mine.email, redirectTo: ROUTES.AUTH.RESET_PASSWORD },
    })
    await executeMutation({ options: resetPasswordMutation, variables: { password: NEW_PASSWORD, token: resetToken(mine.email) } })

    await expect(canSignIn({ email: mine.email, password: NEW_PASSWORD })).resolves.toBe(true)
  })

  it("ends the session, and answers a visitor who has none as well", async () => {
    const { headers } = await openAccount()

    await executeMutation({ options: signOutUserMutation, variables: undefined })
    await executeMutation({ options: signOutUserMutation, variables: undefined })

    await expect(auth.api.getSession({ headers })).resolves.toBeNull()
  })
})

describe("two-factor authentication through the browser's client", () => {
  it("is turned on with the password and confirmed with a code", async () => {
    const { account: mine, userId } = await openAccount()

    const setup = await executeMutation({ options: enableTwoFactorMutation, variables: CONFIRMED })
    assert(setup.method === TWO_FACTOR.METHOD.TOTP)
    const secret = present(new URL(setup.totpURI).searchParams.get("secret"))

    await expect(findUser(mine.email)).resolves.toMatchObject({ twoFactorEnabled: false })

    await executeMutation({ options: verifyTotpMutation, variables: { code: totpCode({ secret }) } })

    await expect(findUser(mine.email)).resolves.toMatchObject({ twoFactorEnabled: true })
    await expect(db.$count(twoFactor, eq(twoFactor.userId, userId))).resolves.toBe(1)
  })

  it("is turned off with the password", async () => {
    const { account: mine } = await openAccountWithTwoFactor()

    await executeMutation({ options: disableTwoFactorMutation, variables: CONFIRMED })

    await expect(findUser(mine.email)).resolves.toMatchObject({ twoFactorEnabled: false })
  })

  it("gives new backup codes, and none of the old ones", async () => {
    await openAccountWithTwoFactor()

    const { backupCodes } = await executeMutation({ options: generateBackupCodesMutation, variables: CONFIRMED })

    expect(backupCodes).toHaveLength(LIBRARY_BACKUP_CODES)
    expect(backupCodes).not.toContain(BACKUP_CODE)
  })

  it.each([
    { name: "a backup code", run: () => executeMutation({ options: verifyBackupCodeMutation, variables: { code: BACKUP_CODE } }) },
    {
      name: "the app's code",
      run: () => executeMutation({ options: verifyTotpMutation, variables: { code: totpCode({ secret: TEST_TWO_FACTOR_SECRET }) } }),
    },
  ])("finishes a sign-in with $name", async ({ run }) => {
    const { userId } = await waitForTwoFactorCode()
    const before = await db.$count(session, eq(session.userId, userId))

    await run()

    await expect(db.$count(session, eq(session.userId, userId))).resolves.toBe(before + 1)
  })
})
