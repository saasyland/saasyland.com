import { asc, eq } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { openBrowser } from "~/src/integrations/better-auth/__test__/fixtures/auth.browser.fixture"
import {
  browserHeaders,
  findUser,
  freshCookies,
  promoteToAdmin,
  signUpAndVerify,
  signedInAdmin,
  turnOnTwoFactor,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { account } from "~/src/modules/account/account.schema"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { session } from "~/src/modules/session/session.schema"
import { revokeUserSessionsMutation } from "~/src/modules/session/use-cases/revoke-user-sessions"
import { banUserMutation } from "~/src/modules/user/use-cases/ban-user"
import { createUserMutation } from "~/src/modules/user/use-cases/create-user"
import { deleteUserMutation } from "~/src/modules/user/use-cases/delete-user"
import { impersonateUserMutation } from "~/src/modules/user/use-cases/impersonate-user"
import { renameUserMutation } from "~/src/modules/user/use-cases/rename-user"
import { setUserPasswordMutation } from "~/src/modules/user/use-cases/set-user-password"
import { setUserRoleMutation } from "~/src/modules/user/use-cases/set-user-role"
import { stopImpersonatingUserMutation } from "~/src/modules/user/use-cases/stop-impersonating-user"
import { unbanUserMutation } from "~/src/modules/user/use-cases/unban-user"
import { USER } from "~/src/modules/user/user.constants"
import { user } from "~/src/modules/user/user.schema"

import { present } from "~/src/lib/testing/lib/present"
import { executeMutation } from "~/src/lib/testing/lib/query"

const LIBRARY_LIMIT = 100
const NEW_EMAIL = "made-by-an-admin@example.test"
const NEW_NAME = "Renamed User"
const NEW_PASSWORD = "AdminChosenSecret1!"

const ACTIONS = [
  {
    action: AUDIT_LOG.ACTION.BAN,
    banned: false,
    change: { banned: true, sessions: 0 },
    limit: LIBRARY_LIMIT,
    name: "banUser",
    run: (userId: string) => executeMutation({ options: banUserMutation, variables: { banReason: "Spam", userId } }),

    runInvalid: (userId: string) =>
      executeMutation({ options: banUserMutation, variables: { banReason: "b".repeat(USER.BAN_REASON_MAX_LENGTH + 1), userId } }),
  },
  {
    action: AUDIT_LOG.ACTION.CREATE,
    banned: false,
    change: { createdAccounts: 1 },
    limit: LIBRARY_LIMIT,
    name: "createUser",

    run: () =>
      executeMutation({
        options: createUserMutation,
        variables: { email: NEW_EMAIL, name: NEW_NAME, password: NEW_PASSWORD, role: AUTH.ROLE.EDITOR },
      }),

    runInvalid: () =>
      executeMutation({
        options: createUserMutation,
        variables: { email: NEW_EMAIL, name: NEW_NAME, password: "short", role: AUTH.ROLE.EDITOR },
      }),
  },
  {
    action: AUDIT_LOG.ACTION.DELETE,
    banned: false,
    change: { banned: undefined, name: undefined, role: undefined, sessions: 0 },
    limit: LIBRARY_LIMIT,
    name: "deleteUser",
    run: (userId: string) => executeMutation({ options: deleteUserMutation, variables: { userId } }),
    runInvalid: () => executeMutation({ options: deleteUserMutation, variables: { userId: "" } }),
  },
  {
    action: AUDIT_LOG.ACTION.IMPERSONATE,
    banned: false,
    change: { impersonated: true, sessions: 2 },
    limit: LIBRARY_LIMIT,
    name: "impersonateUser",
    run: (userId: string) => executeMutation({ options: impersonateUserMutation, variables: { userId } }),
    runInvalid: () => executeMutation({ options: impersonateUserMutation, variables: { userId: "" } }),
  },
  {
    action: AUDIT_LOG.ACTION.UPDATE,
    banned: false,
    change: { name: NEW_NAME },
    limit: LIBRARY_LIMIT,
    name: "renameUser",
    run: (userId: string) => executeMutation({ options: renameUserMutation, variables: { name: NEW_NAME, userId } }),
    runInvalid: (userId: string) => executeMutation({ options: renameUserMutation, variables: { name: "", userId } }),
  },
  {
    action: AUDIT_LOG.ACTION.REVOKE_SESSIONS,
    banned: false,
    change: { sessions: 0 },
    limit: LIBRARY_LIMIT,
    name: "revokeUserSessions",
    run: (userId: string) => executeMutation({ options: revokeUserSessionsMutation, variables: { userId } }),
    runInvalid: () => executeMutation({ options: revokeUserSessionsMutation, variables: { userId: "" } }),
  },
  {
    action: AUDIT_LOG.ACTION.SET_PASSWORD,
    banned: false,
    change: { hasNewPassword: true, sessions: 0 },
    limit: RATE_LIMIT.LIMITS.SENSITIVE.max,
    name: "setUserPassword",
    run: (userId: string) => executeMutation({ options: setUserPasswordMutation, variables: { newPassword: NEW_PASSWORD, userId } }),
    runInvalid: (userId: string) => executeMutation({ options: setUserPasswordMutation, variables: { newPassword: "short", userId } }),
  },
  {
    action: AUDIT_LOG.ACTION.SET_ROLE,
    banned: false,
    change: { role: AUTH.ROLE.EDITOR },
    limit: LIBRARY_LIMIT,
    name: "setUserRole",
    run: (userId: string) => executeMutation({ options: setUserRoleMutation, variables: { role: AUTH.ROLE.EDITOR, userId } }),
    runInvalid: () => executeMutation({ options: setUserRoleMutation, variables: { role: AUTH.ROLE.EDITOR, userId: "" } }),
  },
  {
    action: AUDIT_LOG.ACTION.UNBAN,
    banned: true,
    change: { banned: false },
    limit: LIBRARY_LIMIT,
    name: "unbanUser",
    run: (userId: string) => executeMutation({ options: unbanUserMutation, variables: { userId } }),
    runInvalid: () => executeMutation({ options: unbanUserMutation, variables: { userId: "" } }),
  },
]

const signedInAs = async (role: (typeof AUTH.ROLES)[number]): Promise<Headers> => {
  const { headers, userId } = await signUpAndVerify()
  await turnOnTwoFactor(userId)
  await db.update(user).set({ role }).where(eq(user.id, userId))

  return headers
}

const REFUSED_CALLERS = [
  {
    caller: "a caller without a session",
    code: ERROR_CODES.UNAUTHORIZED.code,
    event: LOG_EVENT.SECURITY.ADMIN_ACTION,
    openSession: () => Promise.resolve(browserHeaders()),
  },
  {
    caller: "a customer",
    code: ERROR_CODES.FORBIDDEN.code,
    event: LOG_EVENT.SECURITY.ADMIN_ACTION,
    openSession: () => signedInAs(AUTH.ROLE.CUSTOMER),
  },
  {
    caller: "an editor",
    code: ERROR_CODES.FORBIDDEN.code,
    event: LOG_EVENT.SECURITY.ADMIN_ACTION,
    openSession: () => signedInAs(AUTH.ROLE.EDITOR),
  },
  {
    caller: "an admin without two-factor authentication",
    code: ERROR_CODES.TWO_FACTOR_NOT_ENABLED.code,
    event: LOG_EVENT.SECURITY.PERMISSION_REFUSED,

    openSession: async () => {
      const { headers, userId } = await signUpAndVerify()
      await promoteToAdmin({ twoFactorEnabled: false, userId })

      return headers
    },
  },
]

const SECURITY_EVENTS = new Set<string | undefined>([LOG_EVENT.SECURITY.ADMIN_ACTION, LOG_EVENT.SECURITY.PERMISSION_REFUSED])

const written: object[] = []

const write = (entry: object): void => {
  written.push(entry)
}

beforeEach(() => {
  written.splice(0)
  vi.spyOn(console, "info").mockImplementation(write)
  vi.spyOn(console, "warn").mockImplementation(write)
})

const securityLog = (): readonly object[] =>
  written.filter((entry) => SECURITY_EVENTS.has(testingZodSchemas.loggedEntry.safeParse(entry).data?.event))

const auditOf = async (actorId: string): Promise<string[]> => {
  const rows = await db.select({ action: auditLog.action }).from(auditLog).where(eq(auditLog.actorId, actorId)).orderBy(asc(auditLog.id))

  return rows.map(({ action }) => action)
}

const stateOf = async (userId: string) => {
  const [[row], sessions, accounts, createdAccounts, { password }] = await Promise.all([
    db.select({ banned: user.banned, name: user.name, role: user.role }).from(user).where(eq(user.id, userId)),
    db.select({ impersonatedBy: session.impersonatedBy }).from(session).where(eq(session.userId, userId)),
    db.select({ password: account.password }).from(account).where(eq(account.userId, userId)),
    db.$count(user, eq(user.email, NEW_EMAIL)),
    auth.$context,
  ])
  const matches = await Promise.all(accounts.map(({ password: hash }) => password.verify({ hash: present(hash), password: NEW_PASSWORD })))

  return {
    banned: row?.banned,
    createdAccounts,
    hasNewPassword: matches.includes(true),
    impersonated: sessions.some(({ impersonatedBy }) => Boolean(impersonatedBy)),
    name: row?.name,
    role: row?.role,
    sessions: sessions.length,
  }
}

const targetOf = async (banned: boolean): Promise<string> => {
  const { userId } = await signUpAndVerify()
  await db.update(user).set({ banned }).where(eq(user.id, userId))

  return userId
}

describe.each(ACTIONS)("$name through the browser's client", ({ action, banned, change, limit, run, runInvalid }) => {
  it("does its work for an admin and is in the audit log once, and not in the security log", async () => {
    const admin = await signedInAdmin()
    const userId = await targetOf(banned)
    const before = await stateOf(userId)
    openBrowser(admin.headers)

    await run(userId)

    await expect(stateOf(userId)).resolves.toStrictEqual({ ...before, ...change })
    await expect(auditOf(admin.userId)).resolves.toStrictEqual([action])
    expect(securityLog()).toStrictEqual([])
  })

  it.each(REFUSED_CALLERS)("refuses $caller, changes nothing and logs the refusal once", async ({ code, event, openSession }) => {
    const userId = await targetOf(banned)
    const before = await stateOf(userId)
    openBrowser(await openSession())

    await expect(run(userId)).rejects.toThrow(code)

    await expect(stateOf(userId)).resolves.toStrictEqual(before)
    expect(securityLog()).toMatchObject([{ event, outcome: AUDIT_LOG.SECURITY_OUTCOME.REFUSED }])
  })

  it("refuses input that breaks the form's rules, and a caller who asks more often than the limit allows", async () => {
    const admin = await signedInAdmin()
    const userId = await targetOf(banned)
    const before = await stateOf(userId)
    openBrowser(admin.headers)

    const answers = await Array.fromAsync({ length: limit + 1 }, async () => {
      const [answer] = await Promise.allSettled([runInvalid(userId)])

      return answer
    })

    expect(answers).toMatchObject([
      ...Array.from({ length: limit }, () => ({ reason: { message: ERROR_CODES.VALIDATION_ERROR.code } })),
      { reason: { message: ERROR_CODES.TOO_MANY_REQUESTS.code } },
    ])
    await expect(stateOf(userId)).resolves.toStrictEqual(before)
  })
})

describe("stopImpersonatingUser through the browser's client", () => {
  it("gives the admin their own session back and is in the audit log of the impersonated account", async () => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()
    const { headers } = await auth.api.impersonateUser({ body: { userId: target.userId }, headers: admin.headers, returnHeaders: true })
    openBrowser(browserHeaders({ cookie: freshCookies(headers) }))
    const { id, name } = await findUser(target.account.email)

    await expect(executeMutation({ options: stopImpersonatingUserMutation, variables: { id, name } })).resolves.toMatchObject({
      user: { id: admin.userId },
    })

    await expect(stateOf(target.userId)).resolves.toMatchObject({ impersonated: false, sessions: 1 })
    await expect(auditOf(admin.userId)).resolves.toStrictEqual([AUDIT_LOG.ACTION.IMPERSONATE, AUDIT_LOG.ACTION.STOP_IMPERSONATING])
  })

  it("refuses a caller without a session and logs the refusal once", async () => {
    openBrowser(browserHeaders())

    await expect(executeMutation({ options: stopImpersonatingUserMutation, variables: { id: "nobody", name: "Nobody" } })).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED.code,
    )

    expect(securityLog()).toMatchObject([{ outcome: AUDIT_LOG.SECURITY_OUTCOME.REFUSED }])
  })
})
