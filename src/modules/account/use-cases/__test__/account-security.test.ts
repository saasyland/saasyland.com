import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation, executeQuery } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { ACCOUNT_EMAIL_PURPOSE } from "~/src/modules/account/account.constants"
import { account } from "~/src/modules/account/account.schema"
import { changePasswordMutation } from "~/src/modules/account/use-cases/change-password"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { setPasswordMutation } from "~/src/modules/account/use-cases/set-password"
import { unlinkAccountMutation } from "~/src/modules/account/use-cases/unlink-account"
import { session } from "~/src/modules/session/session.schema"
import { user } from "~/src/modules/user/user.schema"

const ORIGIN = "http://127.0.0.1:3000"
const NEW_PASSWORD = "SecretPass1!longer"
const CREATED_AT = new Date("2026-11-01T00:00:00Z")
const ACCOUNT_ID = "01900000-0000-7000-8000-0000000000a1"
const OTHER_USER_ID = "01900000-0000-7000-8000-0000000000b2"
const LINKED_LATER_AT = new Date("2026-11-02T00:00:00Z")

const request = vi.hoisted(() => ({ headers: new Headers() }))

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

vi.mock(import("@tanstack/react-start/server"), () => ({
  getRequest: vi.fn<() => Request>(() => new Request(`${ORIGIN}/app/settings`, { headers: request.headers })),
}))

const linkedAccount = ({
  overrides = {},
  providerId,
}: {
  readonly overrides?: Partial<typeof account.$inferInsert>
  readonly providerId: string
}): typeof account.$inferInsert => ({
  accountId: `${providerId}-account`,
  createdAt: CREATED_AT,
  id: `${providerId}-row`,
  providerId,
  updatedAt: CREATED_AT,
  userId: createAuthSessionFixture().user.id,
  ...overrides,
})

beforeEach(() => {
  request.headers = new Headers({ referer: `${ORIGIN}/pl-PL/app/settings?tab=security` })
  signInAs()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("changePassword", () => {
  it("always signs out the other devices of the account", async () => {
    const changePassword = vi
      .spyOn(auth.api, "changePassword")
      .mockResolvedValue({ token: "new-token", user: createAuthSessionFixture().user })

    await executeMutation({ options: changePasswordMutation, variables: { currentPassword: "OldSecret1!", newPassword: NEW_PASSWORD } })

    expect(changePassword).toHaveBeenCalledWith(
      expect.objectContaining({ body: { currentPassword: "OldSecret1!", newPassword: NEW_PASSWORD, revokeOtherSessions: true } }),
    )
  })
})

describe("setPassword", () => {
  it("adds a password, signs out the other devices and tells the account in the page's language", async () => {
    const setPassword = vi.spyOn(auth.api, "setPassword").mockResolvedValue({ status: true })
    const { session: current, user: owner } = createAuthSessionFixture()
    await db.delete(user)
    await db.insert(user).values({ email: owner.email, id: owner.id, name: owner.name })
    await db.insert(session).values([current, { ...current, id: "elsewhere", token: "elsewhere-token" }])

    await expect(executeMutation({ options: setPasswordMutation, variables: { newPassword: NEW_PASSWORD } })).resolves.toStrictEqual({
      status: true,
    })

    expect(setPassword).toHaveBeenCalledWith(expect.objectContaining({ body: { newPassword: NEW_PASSWORD } }))
    await expect(db.select({ id: session.id }).from(session)).resolves.toStrictEqual([{ id: current.id }])

    const [email] = getSentEmails(createAuthSessionFixture().user.email)

    expect(email?.idempotencyKey?.startsWith(`${ACCOUNT_EMAIL_PURPOSE.PASSWORD_CHANGED}/`)).toBe(true)
    expect(email?.html).toContain('lang="pl-PL"')
  })

  it("refuses a password that is too short before Better Auth sees it", async () => {
    const setPassword = vi.spyOn(auth.api, "setPassword")

    await expect(executeMutation({ options: setPasswordMutation, variables: { newPassword: "short" } })).rejects.toThrow(
      ERROR_CODES.VALIDATION,
    )
    expect(setPassword).not.toHaveBeenCalled()
  })
})

describe("listAccounts", () => {
  it("lists the caller's sign-in methods without their tokens, oldest first, and none of another account's", async () => {
    const { user: owner } = createAuthSessionFixture()
    await db.delete(user)
    await db.insert(user).values([
      { email: owner.email, id: owner.id, name: owner.name },
      { email: "someone-else@example.test", id: OTHER_USER_ID, name: "Someone else" },
    ])
    await db
      .insert(account)
      .values([
        linkedAccount({ overrides: { createdAt: LINKED_LATER_AT, password: null }, providerId: AUTH_PROVIDER.GITHUB }),
        linkedAccount({ overrides: { password: "hashed-password" }, providerId: AUTH_PROVIDER.CREDENTIAL }),
        linkedAccount({ overrides: { id: "someone-else-row", userId: OTHER_USER_ID }, providerId: AUTH_PROVIDER.GOOGLE }),
      ])

    await expect(executeQuery(listAccountsQuery)).resolves.toStrictEqual([
      { createdAt: CREATED_AT, id: `${AUTH_PROVIDER.CREDENTIAL}-row`, providerId: AUTH_PROVIDER.CREDENTIAL },
      { createdAt: LINKED_LATER_AT, id: `${AUTH_PROVIDER.GITHUB}-row`, providerId: AUTH_PROVIDER.GITHUB },
    ])
  })

  it("is for signed-in users only", async () => {
    signOut()

    await expect(executeQuery(listAccountsQuery)).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})

describe("unlinkAccount", () => {
  it("disconnects one of the caller's accounts by its row ID", async () => {
    const unlink = vi.spyOn(auth.api, "unlinkAccount").mockResolvedValue({ status: true })

    await expect(executeMutation({ options: unlinkAccountMutation, variables: { accountId: ACCOUNT_ID } })).resolves.toStrictEqual({
      status: true,
    })
    expect(unlink).toHaveBeenCalledWith(expect.objectContaining({ body: { accountId: ACCOUNT_ID } }))
  })

  it("is for signed-in users only", async () => {
    signOut()

    await expect(executeMutation({ options: unlinkAccountMutation, variables: { accountId: ACCOUNT_ID } })).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED,
    )
  })
})
