import { ADMIN_ERROR_CODES } from "better-auth/client/plugins"
import { asc, eq } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"
import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"

import {
  AUTH_TEST_PASSWORD,
  browserHeaders,
  createTestAccount,
  emailToken,
  promoteToAdmin,
  signIn,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { SECONDS_PER_HOUR } from "~/src/modules/_core/constants/time"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { session } from "~/src/modules/session/session.schema"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

const BAN_SECONDS = SECONDS_PER_HOUR
const MS_PER_SECOND = 1000
const COUNTRY = "PL"
const NEW_PASSWORD = "AdminChosenSecret1!"

const signedInAdmin = async () => {
  const admin = await signUpAndVerify()
  await promoteToAdmin({ userId: admin.userId })
  const headers = new Headers(admin.headers)
  headers.set(COUNTRY_HEADER, COUNTRY.toLowerCase())

  return { ...admin, headers }
}

const entriesAbout = (targetId: string) =>
  db
    .select({
      action: auditLog.action,
      actorId: auditLog.actorId,
      banExpiresAt: auditLog.banExpiresAt,
      banReason: auditLog.banReason,
      country: auditLog.country,
      role: auditLog.role,
    })
    .from(auditLog)
    .where(eq(auditLog.targetId, targetId))
    .orderBy(asc(auditLog.id))

const impersonationSchema = zod.object({ impersonatedBy: zod.string(), token: zod.string() })
const signedInSchema = zod.object({ session: zod.object({ token: zod.string() }) })

const impersonationOf = async (userId: string) => {
  const sessions = await db
    .select({ impersonatedBy: session.impersonatedBy, token: session.token })
    .from(session)
    .where(eq(session.userId, userId))

  return impersonationSchema.parse(sessions.find(({ impersonatedBy }) => impersonatedBy !== null))
}

const freshCookies = (headers: Headers): string =>
  headers
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1).join(""))
    .filter((cookie) => !cookie.endsWith("="))
    .join("; ")

describe("the audit log plugin", () => {
  it("records who banned and unbanned a user, with the reason, the end of the ban and the request's country", async () => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()
    const before = Date.now()

    await auth.api.banUser({ body: { banExpiresIn: BAN_SECONDS, banReason: "Spam", userId: target.userId }, headers: admin.headers })
    await auth.api.unbanUser({ body: { userId: target.userId }, headers: admin.headers })
    await auth.api.banUser({ body: { userId: target.userId }, headers: admin.headers })

    const [banned, unbanned, bannedAgain] = await entriesAbout(target.userId)

    expect(banned).toMatchObject({ action: AUDIT_LOG_ACTION.BAN, actorId: admin.userId, banReason: "Spam", country: COUNTRY, role: null })
    expect(banned?.banExpiresAt?.getTime()).toBeGreaterThanOrEqual(before + BAN_SECONDS * MS_PER_SECOND - MS_PER_SECOND)
    expect(unbanned).toMatchObject({ action: AUDIT_LOG_ACTION.UNBAN, actorId: admin.userId, banExpiresAt: null, banReason: null })
    expect(bannedAgain).toMatchObject({ action: AUDIT_LOG_ACTION.BAN, banExpiresAt: null, banReason: null })
  })

  it("records nothing when Better Auth refuses the action", async () => {
    const admin = await signedInAdmin()

    await expect(auth.api.banUser({ body: { userId: admin.userId }, headers: admin.headers })).rejects.toThrow(
      ADMIN_ERROR_CODES.YOU_CANNOT_BAN_YOURSELF.message,
    )

    await expect(entriesAbout(admin.userId)).resolves.toStrictEqual([])
  })

  it("records a role change made through set-role or update-user, and edits, bans and unbans made through update-user", async () => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()

    await auth.api.setRole({ body: { role: ROLE_CODES.ADMIN, userId: target.userId }, headers: admin.headers })
    await auth.api.adminUpdateUser({ body: { data: { role: ROLE_CODES.CUSTOMER }, userId: target.userId }, headers: admin.headers })
    await auth.api.adminUpdateUser({ body: { data: { name: "Renamed" }, userId: target.userId }, headers: admin.headers })
    await auth.api.adminUpdateUser({
      body: { data: { banReason: "Chargebacks", banned: true }, userId: target.userId },
      headers: admin.headers,
    })
    await auth.api.adminUpdateUser({ body: { data: { banned: false }, userId: target.userId }, headers: admin.headers })

    await expect(entriesAbout(target.userId)).resolves.toMatchObject([
      { action: AUDIT_LOG_ACTION.SET_ROLE, actorId: admin.userId, role: ROLE_CODES.ADMIN },
      { action: AUDIT_LOG_ACTION.SET_ROLE, actorId: admin.userId, role: ROLE_CODES.CUSTOMER },
      { action: AUDIT_LOG_ACTION.UPDATE, actorId: admin.userId, role: null },
      { action: AUDIT_LOG_ACTION.BAN, banReason: "Chargebacks" },
      { action: AUDIT_LOG_ACTION.UNBAN },
    ])
  })

  it("records the start and the end of an impersonation under the admin who impersonated", async () => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()

    const started = await auth.api.impersonateUser({ body: { userId: target.userId }, headers: admin.headers, returnHeaders: true })
    await auth.api.stopImpersonating({ headers: browserHeaders({ cookie: freshCookies(started.headers) }) })

    await expect(entriesAbout(target.userId)).resolves.toMatchObject([
      { action: AUDIT_LOG_ACTION.IMPERSONATE, actorId: admin.userId, country: COUNTRY },
      { action: AUDIT_LOG_ACTION.STOP_IMPERSONATING, actorId: admin.userId, country: null },
    ])
  })
})

describe("the audit log plugin, for staff changes to an account and its sessions", () => {
  it("records an account an admin creates, the password an admin sets and the sessions an admin ends", async () => {
    const admin = await signedInAdmin()
    const { email, name } = createTestAccount()

    const created = await auth.api.createUser({ body: { email, name, password: AUTH_TEST_PASSWORD }, headers: admin.headers })
    await db.update(user).set({ emailVerified: true }).where(eq(user.id, created.user.id))
    await auth.api.setUserPassword({ body: { newPassword: NEW_PASSWORD, userId: created.user.id }, headers: admin.headers })
    const signedIn = await signIn({ email, password: NEW_PASSWORD })
    const revoked = signedInSchema.parse(await auth.api.getSession({ headers: signedIn }))
    await auth.api.revokeUserSession({ body: { sessionToken: revoked.session.token }, headers: admin.headers })
    await signIn({ email, password: NEW_PASSWORD })
    await auth.api.revokeUserSessions({ body: { userId: created.user.id }, headers: admin.headers })

    await expect(auth.api.getSession({ headers: signedIn })).resolves.toBeNull()
    await expect(entriesAbout(created.user.id)).resolves.toMatchObject([
      { action: AUDIT_LOG_ACTION.CREATE, actorId: admin.userId, country: COUNTRY },
      { action: AUDIT_LOG_ACTION.SET_PASSWORD, actorId: admin.userId, country: COUNTRY },
      { action: AUDIT_LOG_ACTION.REVOKE_SESSION, actorId: admin.userId, country: COUNTRY },
      { action: AUDIT_LOG_ACTION.REVOKE_SESSIONS, actorId: admin.userId, country: COUNTRY },
    ])
  })

  it("records the end of an impersonation whose session is revoked or signed out, under the admin who impersonated", async () => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()

    await auth.api.impersonateUser({ body: { userId: target.userId }, headers: admin.headers })
    const impersonation = await impersonationOf(target.userId)
    await auth.api.revokeUserSession({ body: { sessionToken: impersonation.token }, headers: admin.headers })
    const signedOut = await auth.api.impersonateUser({ body: { userId: target.userId }, headers: admin.headers, returnHeaders: true })
    await auth.api.signOut({ headers: browserHeaders({ cookie: freshCookies(signedOut.headers) }) })

    await expect(entriesAbout(target.userId)).resolves.toMatchObject([
      { action: AUDIT_LOG_ACTION.IMPERSONATE, actorId: admin.userId },
      { action: AUDIT_LOG_ACTION.REVOKE_SESSION, actorId: admin.userId },
      { action: AUDIT_LOG_ACTION.STOP_IMPERSONATING, actorId: admin.userId, country: COUNTRY },
      { action: AUDIT_LOG_ACTION.IMPERSONATE, actorId: admin.userId },
      { action: AUDIT_LOG_ACTION.STOP_IMPERSONATING, actorId: admin.userId, country: null },
    ])
  })

  it("records no end for an impersonation that had already expired, nor for a session deleted outside a request", async () => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()
    await auth.api.impersonateUser({ body: { userId: target.userId }, headers: admin.headers })
    await db
      .update(session)
      .set({ expiresAt: new Date(Date.now() - MS_PER_SECOND) })
      .where(eq(session.userId, target.userId))

    await auth.api.revokeUserSessions({ body: { userId: target.userId }, headers: admin.headers })
    await auth.api.impersonateUser({ body: { userId: target.userId }, headers: admin.headers })
    const { internalAdapter } = await auth.$context
    const impersonation = await impersonationOf(target.userId)
    await internalAdapter.deleteSession(impersonation.token)

    await expect(entriesAbout(target.userId)).resolves.toMatchObject([
      { action: AUDIT_LOG_ACTION.IMPERSONATE },
      { action: AUDIT_LOG_ACTION.REVOKE_SESSIONS },
      { action: AUDIT_LOG_ACTION.IMPERSONATE },
    ])
  })
})

describe("the audit log plugin, for deleted accounts", () => {
  it("records an account an admin removes", async () => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()

    await auth.api.removeUser({ body: { userId: target.userId }, headers: admin.headers })

    await expect(entriesAbout(target.userId)).resolves.toMatchObject([{ action: AUDIT_LOG_ACTION.DELETE, actorId: admin.userId }])
  })

  it("records an account deleted by its owner with the emailed token, and not the request that only sends the email", async () => {
    const { account, headers, userId } = await signUpAndVerify()

    await auth.api.deleteUser({ body: { callbackURL: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, password: account.password }, headers })
    await flushWaitUntil()

    await expect(entriesAbout(userId)).resolves.toStrictEqual([])

    await auth.api.deleteUser({
      body: { token: emailToken({ path: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, recipient: account.email }) },
      headers,
    })

    await expect(entriesAbout(userId)).resolves.toMatchObject([{ action: AUDIT_LOG_ACTION.DELETE, actorId: userId }])
  })

  it("records an account deleted through Better Auth's callback link, and nothing for a request without a session", async () => {
    const { account, headers, userId } = await signUpAndVerify()
    await auth.api.deleteUser({ body: { callbackURL: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, password: account.password }, headers })
    await flushWaitUntil()
    const callback = new URL(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.DELETE_USER_CALLBACK}`, TEST_APP_URL)
    callback.searchParams.set("token", emailToken({ path: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, recipient: account.email }))

    await auth.handler(new Request(callback, { headers: browserHeaders() }))

    await expect(entriesAbout(userId)).resolves.toStrictEqual([])

    await auth.handler(new Request(callback, { headers }))

    await expect(entriesAbout(userId)).resolves.toMatchObject([{ action: AUDIT_LOG_ACTION.DELETE, actorId: userId }])
  })
})
