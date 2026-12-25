import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { executeMutation, executeQuery } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import {
  AUTH_TEST_PASSWORD,
  browserHeaders,
  emailToken,
  findUser,
  promoteToAdmin,
  signIn,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { AUTH_ERRORS } from "~/src/integrations/better-auth/auth.errors"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { INVITATION_EMAIL_PURPOSE, INVITATION_STATUS, INVITATION_TOKEN_LENGTH } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import { acceptInvitationMutation } from "~/src/modules/invitation/use-cases/accept-invitation"
import { claimInvitationMutation } from "~/src/modules/invitation/use-cases/claim-invitation"
import { createInvitationMutation } from "~/src/modules/invitation/use-cases/create-invitation"
import { invitationQuery } from "~/src/modules/invitation/use-cases/get-invitation"
import { listInvitationsQuery } from "~/src/modules/invitation/use-cases/list-invitations"
import { resendInvitationMutation } from "~/src/modules/invitation/use-cases/resend-invitation"
import { revokeInvitationMutation } from "~/src/modules/invitation/use-cases/revoke-invitation"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

const INVITEE_NAME = "Invited Person"

const inviteeEmail = (): string => `invitee-${crypto.randomUUID()}@example.test`

const actAs = (headers: Headers): void => {
  vi.mocked(getRequest).mockReturnValue(new Request(`${TEST_APP_URL}/_serverFn`, { headers }))
}

const signedInAdmin = async () => {
  const admin = await signUpAndVerify()
  await promoteToAdmin({ userId: admin.userId })
  actAs(admin.headers)

  return admin
}

const invite = ({
  email,
  role = ROLE_CODES.CUSTOMER,
}: {
  readonly email: string
  readonly role?: (typeof ROLE_CODES)[keyof typeof ROLE_CODES]
}) => executeMutation({ options: createInvitationMutation, variables: { email, locale: "pl-PL", role } })

const inviteToken = (email: string): string => emailToken({ path: ROUTES.AUTH.INVITE, recipient: email })

const auditEntriesAbout = (targetId: string) =>
  db
    .select({ action: auditLog.action, actorId: auditLog.actorId, role: auditLog.role })
    .from(auditLog)
    .where(eq(auditLog.targetId, targetId))
    .orderBy(auditLog.id)

const linkOf = async (token: string) => {
  const { invitation: link } = await executeQuery(invitationQuery({ token }))

  return link
}

const openInvitation = async (email: string) => {
  const rows = await executeQuery(listInvitationsQuery)

  return rows.find((row) => row.email === email)
}

const openId = async (email: string): Promise<string> => {
  const row = present(await openInvitation(email))

  return row.id
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("inviting a user", () => {
  it("emails a link in the chosen language and lists the invitation as pending, with who sent it", async () => {
    const admin = await signedInAdmin()
    const email = inviteeEmail()

    await expect(invite({ email: email.toUpperCase(), role: ROLE_CODES.ADMIN })).resolves.toStrictEqual({ email })

    const [sent] = getSentEmails(email)

    expect(sent?.idempotencyKey?.startsWith(`${INVITATION_EMAIL_PURPOSE.INVITATION}/`)).toBe(true)
    expect(sent?.html).toContain('lang="pl-PL"')
    expect(sent?.html).toContain(`/pl-PL${ROUTES.AUTH.INVITE}?token=`)
    await expect(openInvitation(email)).resolves.toMatchObject({
      invitedBy: admin.account.name,
      role: ROLE_CODES.ADMIN,
      status: INVITATION_STATUS.PENDING,
    })
    await expect(linkOf(inviteToken(email))).resolves.toStrictEqual({ email, role: ROLE_CODES.ADMIN, status: INVITATION_STATUS.PENDING })
    await expect(auditEntriesAbout(await openId(email))).resolves.toStrictEqual([
      { action: AUDIT_LOG_ACTION.INVITE, actorId: admin.userId, role: ROLE_CODES.ADMIN },
    ])
  })

  it("refuses an address that already has an account or an open invitation", async () => {
    const admin = await signedInAdmin()
    const email = inviteeEmail()
    await invite({ email })

    await expect(invite({ email })).rejects.toThrow(ERROR_CODES.CONFLICT)
    await expect(invite({ email: admin.account.email })).rejects.toThrow(ERROR_CODES.CONFLICT)
  })

  it("keeps no invitation when its email cannot be sent", async () => {
    await signedInAdmin()
    const email = inviteeEmail()
    for (let sent = 0; sent < RATE_LIMITS.RECIPIENT_EMAILS.max; sent += 1) {
      await invite({ email })
      await executeMutation({ options: revokeInvitationMutation, variables: { id: await openId(email) } })
    }

    await expect(invite({ email })).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS)
    await expect(openInvitation(email)).resolves.toBeUndefined()
  })

  it("names no inviter once the admin who invited is deleted", async () => {
    const admin = await signedInAdmin()
    const email = inviteeEmail()
    await invite({ email })
    await signedInAdmin()

    await db.delete(user).where(eq(user.id, admin.userId))

    await expect(openInvitation(email)).resolves.toMatchObject({ invitedBy: null })
  })
})

describe("resending and revoking", () => {
  it("sends a new link that replaces the earlier one", async () => {
    await signedInAdmin()
    const email = inviteeEmail()
    await invite({ email })
    const first = inviteToken(email)

    await expect(executeMutation({ options: resendInvitationMutation, variables: { id: await openId(email) } })).resolves.toStrictEqual({
      email,
    })

    const second = inviteToken(email)

    expect(second).not.toBe(first)
    await expect(linkOf(first)).resolves.toBeUndefined()
    await expect(linkOf(second)).resolves.toMatchObject({ status: INVITATION_STATUS.PENDING })
  })

  it("keeps the earlier link when the new one cannot be sent", async () => {
    await signedInAdmin()
    const email = inviteeEmail()
    await invite({ email })
    const id = await openId(email)
    for (let sent = 1; sent < RATE_LIMITS.RECIPIENT_EMAILS.max; sent += 1) {
      await executeMutation({ options: resendInvitationMutation, variables: { id } })
    }

    const last = inviteToken(email)

    await expect(executeMutation({ options: resendInvitationMutation, variables: { id } })).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS)
    await expect(linkOf(last)).resolves.toMatchObject({ status: INVITATION_STATUS.PENDING })
  })

  it("stops the link of a revoked invitation, takes it off the list and records who revoked it", async () => {
    const admin = await signedInAdmin()
    const email = inviteeEmail()
    await invite({ email })
    const id = await openId(email)

    await expect(executeMutation({ options: revokeInvitationMutation, variables: { id } })).resolves.toStrictEqual({ email })

    await expect(linkOf(inviteToken(email))).resolves.toMatchObject({ status: INVITATION_STATUS.REVOKED })
    await expect(openInvitation(email)).resolves.toBeUndefined()
    await expect(executeMutation({ options: revokeInvitationMutation, variables: { id } })).rejects.toThrow(ERROR_CODES.NOT_FOUND)
    await expect(executeMutation({ options: resendInvitationMutation, variables: { id } })).rejects.toThrow(ERROR_CODES.NOT_FOUND)
    await expect(auditEntriesAbout(id)).resolves.toStrictEqual([
      { action: AUDIT_LOG_ACTION.INVITE, actorId: admin.userId, role: ROLE_CODES.CUSTOMER },
      { action: AUDIT_LOG_ACTION.REVOKE_INVITATION, actorId: admin.userId, role: null },
    ])
  })

  it("lists an invitation whose link expired and refuses to accept it", async () => {
    await signedInAdmin()
    const email = inviteeEmail()
    await invite({ email })
    const token = inviteToken(email)
    await db
      .update(invitation)
      .set({ expiresAt: new Date(Date.now() - 1) })
      .where(eq(invitation.email, email))

    await expect(openInvitation(email)).resolves.toMatchObject({ status: INVITATION_STATUS.EXPIRED })
    await expect(linkOf(token)).resolves.toMatchObject({ status: INVITATION_STATUS.EXPIRED })

    actAs(browserHeaders())

    await expect(
      executeMutation({ options: acceptInvitationMutation, variables: { name: INVITEE_NAME, password: AUTH_TEST_PASSWORD, token } }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND)
  })

  it("knows no invitation for a token it never issued", async () => {
    await expect(linkOf("0".repeat(INVITATION_TOKEN_LENGTH))).resolves.toBeUndefined()
  })
})

describe("accepting an invitation", () => {
  it("creates the account with the role and a verified address, signs it in and spends the link", async () => {
    await signedInAdmin()
    const email = inviteeEmail()
    await invite({ email, role: ROLE_CODES.ADMIN })
    const token = inviteToken(email)
    actAs(browserHeaders())

    await expect(
      executeMutation({ options: acceptInvitationMutation, variables: { name: INVITEE_NAME, password: AUTH_TEST_PASSWORD, token } }),
    ).resolves.toStrictEqual({ role: ROLE_CODES.ADMIN })

    const created = await findUser(email)

    expect(created).toMatchObject({ emailVerified: true, name: INVITEE_NAME, role: ROLE_CODES.ADMIN })

    const [accepted] = await db.select().from(invitation).where(eq(invitation.email, email))

    expect(accepted?.acceptedBy).toBe(created.id)
    expect(accepted?.acceptedAt).toBeInstanceOf(Date)
    await expect(linkOf(token)).resolves.toMatchObject({ status: INVITATION_STATUS.ACCEPTED })
    await expect(signIn({ email, password: AUTH_TEST_PASSWORD })).resolves.toBeInstanceOf(Headers)
    await expect(
      executeMutation({ options: acceptInvitationMutation, variables: { name: INVITEE_NAME, password: AUTH_TEST_PASSWORD, token } }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND)
  })

  it("keeps the invitation open when the address signed up in the meantime", async () => {
    await signedInAdmin()
    const email = inviteeEmail()
    await invite({ email })
    const token = inviteToken(email)
    await signUpAndVerify({ email, name: INVITEE_NAME, password: AUTH_TEST_PASSWORD })
    actAs(browserHeaders())

    await expect(
      executeMutation({ options: acceptInvitationMutation, variables: { name: INVITEE_NAME, password: AUTH_TEST_PASSWORD, token } }),
    ).rejects.toThrow(AUTH_ERRORS.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL)
    await expect(linkOf(token)).resolves.toMatchObject({ status: INVITATION_STATUS.PENDING })
  })

  it("removes the new account when the invitation is revoked while it is created", async () => {
    await signedInAdmin()
    const email = inviteeEmail()
    await invite({ email })
    const token = inviteToken(email)
    const { internalAdapter } = await auth.$context
    const createUser = internalAdapter.createUser.bind(internalAdapter)
    vi.spyOn(internalAdapter, "createUser").mockImplementation(async (account, source) => {
      await db.update(invitation).set({ revokedAt: new Date() }).where(eq(invitation.email, email))

      return createUser(account, source)
    })
    actAs(browserHeaders())

    await expect(
      executeMutation({ options: acceptInvitationMutation, variables: { name: INVITEE_NAME, password: AUTH_TEST_PASSWORD, token } }),
    ).rejects.toThrow(AUTH_ERRORS.UNKNOWN_ERROR)
    await expect(db.select().from(user).where(eq(user.email, email))).resolves.toStrictEqual([])
  })

  it("creates no account for a link that is not open", async () => {
    await expect(
      auth.api.acceptInvitation({
        body: { name: INVITEE_NAME, password: AUTH_TEST_PASSWORD, token: "0".repeat(INVITATION_TOKEN_LENGTH) },
        headers: browserHeaders(),
      }),
    ).rejects.toThrow("The invitation is no longer open")
  })

  it("gives a signed-in account with the invited address the role, and renews that browser's session cookie with it", async () => {
    await signedInAdmin()
    const email = inviteeEmail()
    await invite({ email, role: ROLE_CODES.ADMIN })
    const token = inviteToken(email)
    const invitee = await signUpAndVerify({ email, name: INVITEE_NAME, password: AUTH_TEST_PASSWORD })
    const stranger = await signUpAndVerify()

    actAs(stranger.headers)

    await expect(executeMutation({ options: claimInvitationMutation, variables: { token } })).rejects.toThrow(ERROR_CODES.NOT_FOUND)

    actAs(invitee.headers)
    const sessionRead = vi.spyOn(auth.api, "getSession")

    await expect(executeMutation({ options: claimInvitationMutation, variables: { token } })).resolves.toStrictEqual({
      role: ROLE_CODES.ADMIN,
    })
    await expect(findUser(email)).resolves.toMatchObject({ emailVerified: true, role: ROLE_CODES.ADMIN })
    expect(sessionRead).toHaveBeenCalledWith(expect.objectContaining({ query: { disableCookieCache: true } }))
    await expect(linkOf(token)).resolves.toMatchObject({ status: INVITATION_STATUS.ACCEPTED })
  })
})
