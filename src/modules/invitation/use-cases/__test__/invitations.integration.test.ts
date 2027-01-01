import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vite-plus/test"

import {
  AUTH_TEST_PASSWORD,
  browserHeaders,
  emailToken,
  findUser,
  signIn,
  signUpAndVerify,
  signedInAdmin,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import { acceptInvitationMutation } from "~/src/modules/invitation/use-cases/accept-invitation"
import { claimInvitationMutation } from "~/src/modules/invitation/use-cases/claim-invitation"
import { createInvitationMutation } from "~/src/modules/invitation/use-cases/create-invitation"
import { invitationQuery } from "~/src/modules/invitation/use-cases/get-invitation"
import { invitationsQuery } from "~/src/modules/invitation/use-cases/list-invitations"
import { resendInvitationMutation } from "~/src/modules/invitation/use-cases/resend-invitation"
import { revokeInvitationMutation } from "~/src/modules/invitation/use-cases/revoke-invitation"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"

import { present } from "~/src/lib/testing/lib/present"
import { executeMutation, executeQuery } from "~/src/lib/testing/lib/query"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { ROUTES } from "~/src/routes"

const INVITEE_NAME = "Invited Person"

const inviteeEmail = (): string => `invitee-${crypto.randomUUID()}@example.test`

const actAs = (headers: Headers): void => {
  vi.mocked(getRequest).mockReturnValue(new Request(`${TESTING.APP_URL}/_serverFn`, { headers }))
}

const actAsAdmin = async () => {
  const admin = await signedInAdmin()
  actAs(admin.headers)

  return admin
}

const invite = ({
  email,
  role = AUTH.ROLE.CUSTOMER,
}: {
  readonly email: User["select"]["email"]
  readonly role?: (typeof AUTH.ROLE)[keyof typeof AUTH.ROLE]
}) => executeMutation({ options: createInvitationMutation, variables: { email, locale: I18N.SUPPORTED_LOCALE.PL_PL, role } })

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
  const rows = await executeQuery(invitationsQuery)

  return rows.find((row) => row.email === email)
}

const openId = async (email: string): Promise<string> => {
  const row = present(await openInvitation(email))

  return row.id
}

describe("inviting a user", () => {
  it("emails a link in the chosen language and lists the invitation as pending, with who sent it", async () => {
    const admin = await actAsAdmin()
    const email = inviteeEmail()

    await expect(invite({ email: email.toUpperCase(), role: AUTH.ROLE.ADMIN })).resolves.toStrictEqual({ email })

    const [sent] = getSentEmails(email)

    expect(sent?.idempotencyKey?.startsWith(`${INVITATION.EMAIL_PURPOSE.INVITATION}/`)).toBe(true)
    expect(sent?.html).toContain('lang="pl-PL"')
    expect(sent?.html).toContain(`/pl-PL${ROUTES.AUTH.INVITE}?token=`)
    await expect(openInvitation(email)).resolves.toMatchObject({
      invitedBy: admin.account.name,
      role: AUTH.ROLE.ADMIN,
      status: INVITATION.STATUS.PENDING,
    })
    await expect(linkOf(inviteToken(email))).resolves.toStrictEqual({ email, role: AUTH.ROLE.ADMIN, status: INVITATION.STATUS.PENDING })
    await expect(auditEntriesAbout(await openId(email))).resolves.toStrictEqual([
      { action: AUDIT_LOG.ACTION.INVITE, actorId: admin.userId, role: AUTH.ROLE.ADMIN },
    ])
  })

  it("refuses an address that already has an account or an open invitation", async () => {
    const admin = await actAsAdmin()
    const email = inviteeEmail()
    await invite({ email })

    await expect(invite({ email })).rejects.toThrow(ERROR_CODES.CONFLICT.code)
    await expect(invite({ email: admin.account.email })).rejects.toThrow(ERROR_CODES.CONFLICT.code)
  })

  it("keeps no invitation when its email cannot be sent", async () => {
    await actAsAdmin()
    const email = inviteeEmail()
    await Array.fromAsync({ length: RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max }, async () => {
      await invite({ email })
      await executeMutation({ options: revokeInvitationMutation, variables: { id: await openId(email) } })
    })

    await expect(invite({ email })).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS.code)
    await expect(openInvitation(email)).resolves.toBeUndefined()
  })

  it("names no inviter once the admin who invited is deleted", async () => {
    const admin = await actAsAdmin()
    const email = inviteeEmail()
    await invite({ email })
    await actAsAdmin()

    await db.delete(user).where(eq(user.id, admin.userId))

    await expect(openInvitation(email)).resolves.toMatchObject({ invitedBy: null })
  })
})

describe("resending and revoking", () => {
  it("sends a new link that replaces the earlier one", async () => {
    await actAsAdmin()
    const email = inviteeEmail()
    await invite({ email })
    const first = inviteToken(email)

    await expect(executeMutation({ options: resendInvitationMutation, variables: { id: await openId(email) } })).resolves.toStrictEqual({
      email,
    })

    const second = inviteToken(email)

    expect(second).not.toBe(first)
    await expect(linkOf(first)).resolves.toBeUndefined()
    await expect(linkOf(second)).resolves.toMatchObject({ status: INVITATION.STATUS.PENDING })
  })

  it("keeps the earlier link when the new one cannot be sent", async () => {
    await actAsAdmin()
    const email = inviteeEmail()
    await invite({ email })
    const id = await openId(email)
    await Array.fromAsync({ length: RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max - 1 }, () =>
      executeMutation({ options: resendInvitationMutation, variables: { id } }),
    )

    const last = inviteToken(email)

    await expect(executeMutation({ options: resendInvitationMutation, variables: { id } })).rejects.toThrow(
      ERROR_CODES.TOO_MANY_REQUESTS.code,
    )
    await expect(linkOf(last)).resolves.toMatchObject({ status: INVITATION.STATUS.PENDING })
  })

  it("stops the link of a revoked invitation, takes it off the list and records who revoked it", async () => {
    const admin = await actAsAdmin()
    const email = inviteeEmail()
    await invite({ email })
    const id = await openId(email)

    await expect(executeMutation({ options: revokeInvitationMutation, variables: { id } })).resolves.toStrictEqual({ email })

    await expect(linkOf(inviteToken(email))).resolves.toMatchObject({ status: INVITATION.STATUS.REVOKED })
    await expect(openInvitation(email)).resolves.toBeUndefined()
    await expect(executeMutation({ options: revokeInvitationMutation, variables: { id } })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    await expect(executeMutation({ options: resendInvitationMutation, variables: { id } })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    await expect(auditEntriesAbout(id)).resolves.toStrictEqual([
      { action: AUDIT_LOG.ACTION.INVITE, actorId: admin.userId, role: AUTH.ROLE.CUSTOMER },
      { action: AUDIT_LOG.ACTION.REVOKE_INVITATION, actorId: admin.userId, role: null },
    ])
  })

  it("lists an invitation whose link expired and refuses to accept it", async () => {
    await actAsAdmin()
    const email = inviteeEmail()
    await invite({ email })
    const token = inviteToken(email)
    await db
      .update(invitation)
      .set({ expiresAt: new Date(Date.now() - 1) })
      .where(eq(invitation.email, email))

    await expect(openInvitation(email)).resolves.toMatchObject({ status: INVITATION.STATUS.EXPIRED })
    await expect(linkOf(token)).resolves.toMatchObject({ status: INVITATION.STATUS.EXPIRED })

    actAs(browserHeaders())

    await expect(
      executeMutation({ options: acceptInvitationMutation, variables: { name: INVITEE_NAME, password: AUTH_TEST_PASSWORD, token } }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })

  it("knows no invitation for a token it never issued", async () => {
    await expect(linkOf("0".repeat(INVITATION.TOKEN_LENGTH))).resolves.toBeUndefined()
  })
})

describe("accepting an invitation", () => {
  it("creates the account with the role and a verified address, signs it in and spends the link", async () => {
    await actAsAdmin()
    const email = inviteeEmail()
    await invite({ email, role: AUTH.ROLE.ADMIN })
    const token = inviteToken(email)
    actAs(browserHeaders())

    await expect(
      executeMutation({ options: acceptInvitationMutation, variables: { name: INVITEE_NAME, password: AUTH_TEST_PASSWORD, token } }),
    ).resolves.toStrictEqual({ role: AUTH.ROLE.ADMIN })

    const created = await findUser(email)

    expect(created).toMatchObject({ emailVerified: true, name: INVITEE_NAME, role: AUTH.ROLE.ADMIN })

    const [accepted] = await db.select().from(invitation).where(eq(invitation.email, email))

    expect(accepted?.acceptedBy).toBe(created.id)
    expect(accepted?.acceptedAt).toBeInstanceOf(Date)
    await expect(linkOf(token)).resolves.toMatchObject({ status: INVITATION.STATUS.ACCEPTED })
    await expect(signIn({ email, password: AUTH_TEST_PASSWORD })).resolves.toBeInstanceOf(Headers)
    await expect(
      executeMutation({ options: acceptInvitationMutation, variables: { name: INVITEE_NAME, password: AUTH_TEST_PASSWORD, token } }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })

  it("keeps the invitation open when the address signed up in the meantime", async () => {
    await actAsAdmin()
    const email = inviteeEmail()
    await invite({ email })
    const token = inviteToken(email)
    await signUpAndVerify({ email, name: INVITEE_NAME, password: AUTH_TEST_PASSWORD })
    actAs(browserHeaders())

    await expect(
      executeMutation({ options: acceptInvitationMutation, variables: { name: INVITEE_NAME, password: AUTH_TEST_PASSWORD, token } }),
    ).rejects.toThrow(ERROR_CODES.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL.code)
    await expect(linkOf(token)).resolves.toMatchObject({ status: INVITATION.STATUS.PENDING })
  })

  it("removes the new account when the invitation is revoked while it is created", async () => {
    await actAsAdmin()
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
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    await expect(db.select().from(user).where(eq(user.email, email))).resolves.toStrictEqual([])
  })

  it("creates no account for a link that is not open", async () => {
    const accounts = await db.$count(user)
    actAs(browserHeaders())

    await expect(
      executeMutation({
        options: acceptInvitationMutation,
        variables: { name: INVITEE_NAME, password: AUTH_TEST_PASSWORD, token: "0".repeat(INVITATION.TOKEN_LENGTH) },
      }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    await expect(db.$count(user)).resolves.toBe(accounts)
  })

  it("gives a signed-in account with the invited address the role, and renews that browser's session cookie with it", async () => {
    await actAsAdmin()
    const email = inviteeEmail()
    await invite({ email, role: AUTH.ROLE.ADMIN })
    const token = inviteToken(email)
    const invitee = await signUpAndVerify({ email, name: INVITEE_NAME, password: AUTH_TEST_PASSWORD })
    const stranger = await signUpAndVerify()

    actAs(stranger.headers)

    await expect(executeMutation({ options: claimInvitationMutation, variables: { token } })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)

    actAs(invitee.headers)
    const sessionRead = vi.spyOn(auth.api, "getSession")

    await expect(executeMutation({ options: claimInvitationMutation, variables: { token } })).resolves.toStrictEqual({
      role: AUTH.ROLE.ADMIN,
    })
    await expect(findUser(email)).resolves.toMatchObject({ emailVerified: true, role: AUTH.ROLE.ADMIN })
    expect(sessionRead).toHaveBeenCalledWith(expect.objectContaining({ query: { disableCookieCache: true } }))
    await expect(linkOf(token)).resolves.toMatchObject({ status: INVITATION.STATUS.ACCEPTED })
  })

  it.each([
    { given: AUTH.ROLE.ADMIN, invited: AUTH.ROLE.EDITOR },
    { given: AUTH.ROLE.EDITOR, invited: AUTH.ROLE.CUSTOMER },
    { given: AUTH.ROLE.EDITOR, invited: AUTH.ROLE.ADMIN },
  ])("keeps the role $given that an admin gave the account later when it accepts an invitation as $invited", async ({ given, invited }) => {
    await actAsAdmin()
    const email = inviteeEmail()
    await invite({ email, role: invited })
    const token = inviteToken(email)
    const invitee = await signUpAndVerify({ email, name: INVITEE_NAME, password: AUTH_TEST_PASSWORD })
    await db.update(user).set({ role: given }).where(eq(user.id, invitee.userId))
    actAs(invitee.headers)

    await expect(executeMutation({ options: claimInvitationMutation, variables: { token } })).resolves.toStrictEqual({ role: given })
    await expect(findUser(email)).resolves.toMatchObject({ role: given })
    await expect(linkOf(token)).resolves.toMatchObject({ status: INVITATION.STATUS.ACCEPTED })
  })
})
