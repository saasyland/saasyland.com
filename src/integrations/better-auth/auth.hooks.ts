import "@tanstack/react-start/server-only"

import type { AuthContext, HookEndpointContext } from "better-auth"
import { APIError, createAuthMiddleware, createEmailVerificationToken, getSessionFromCtx } from "better-auth/api"
import { deleteSessionCookie } from "better-auth/cookies"
import { generateRandomString } from "better-auth/crypto"
import type { UserWithRole } from "better-auth/plugins/admin"
import { eq } from "drizzle-orm"
import type * as zod from "zod"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { pageCallbackURL } from "~/src/integrations/better-auth/auth.callbacks"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { localeOfPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { TIME } from "~/src/modules/_core/constants/time"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { sendExistingAccountEmail } from "~/src/modules/account/use-cases/send-existing-account-email"
import { sendPasswordChangedEmail } from "~/src/modules/account/use-cases/send-password-changed-email"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { logSecurityEvent } from "~/src/modules/audit-log/audit-log.security"
import { license } from "~/src/modules/license/license.schema"
import { order } from "~/src/modules/order/order.schema"
import { endAdminSessions } from "~/src/modules/session/use-cases/end-admin-sessions"
import { endOtherSessions } from "~/src/modules/session/use-cases/end-other-sessions"
import { subscription } from "~/src/modules/subscription/subscription.schema"
import type { User } from "~/src/modules/user/user.types"
import { sendRepeatedSignUpEmail } from "~/src/modules/verification/use-cases/send-repeated-sign-up-email"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

import { ROUTES } from "~/src/routes"

type UnconfirmedAccount = zod.infer<typeof authZodSchemas.unconfirmedAccount>

export const enforceInputPolicy = createAuthMiddleware(async ({ body, path }) => {
  const result = await authZodSchemas.requestBodies[path]?.safeParseAsync(body)

  if (result?.success === false) {
    throw APIError.from(HTTP.STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR)
  }
})

const holdsNothing = async ({
  context,
  unconfirmed: { accounts, user },
}: {
  readonly context: AuthContext
  readonly unconfirmed: UnconfirmedAccount
}): Promise<boolean> => {
  if (
    user.twoFactorEnabled === true ||
    hasPermission({ permission: { admin: ["access"] }, role: user.role }) ||
    accounts.some(({ providerId }) => providerId !== AUTH.PROVIDER.CREDENTIAL)
  ) {
    return false
  }

  const holdings = await Promise.all([
    context.internalAdapter.listSessions(user.id).then(({ length }) => length),
    db.$count(order, eq(order.userId, user.id)),
    db.$count(license, eq(license.userId, user.id)),
    db.$count(subscription, eq(subscription.userId, user.id)),
  ])

  return holdings.every((held) => held === 0)
}

const bindRepeatedSignUp = async ({
  callbackURL,
  context,
  signUp,
  user,
}: {
  readonly callbackURL: string
  readonly context: AuthContext
  readonly signUp: zod.infer<typeof authZodSchemas.signUp>
  readonly user: UnconfirmedAccount["user"]
}): Promise<void> => {
  const token = await createEmailVerificationToken(
    context.secret,
    user.email,
    undefined,
    AUTH.EMAIL_LINK_LIFETIME_HOURS * TIME.SECONDS_PER_HOUR,
    {
      jti: crypto.randomUUID(),
      userId: user.id,
    },
  )
  const bound: zod.infer<typeof authZodSchemas.repeatedSignUp> = {
    name: signUp.name,
    password: await context.password.hash(signUp.password),
    userId: user.id,
  }
  await context.internalAdapter.createVerificationValue({
    expiresAt: new Date(Date.now() + AUTH.EMAIL_LINK_LIFETIME_HOURS * TIME.SECONDS_PER_HOUR * TIME.MILLISECONDS_PER_SECOND),
    identifier: `${AUTH.REPEATED_SIGN_UP_PREFIX}${token}`,
    value: JSON.stringify(bound),
  })
  await sendRepeatedSignUpEmail({ callbackURL, email: user.email, token })
}

const answerUnconfirmedSignUp = async ({
  context,
  signUp,
  unconfirmed,
}: {
  readonly context: AuthContext
  readonly signUp: zod.infer<typeof authZodSchemas.signUp>
  readonly unconfirmed: UnconfirmedAccount
}): Promise<void> => {
  const callbackURL = signUp.callbackURL ?? pageCallbackURL()

  if (await holdsNothing({ context, unconfirmed })) {
    await bindRepeatedSignUp({ callbackURL, context, signUp, user: unconfirmed.user })

    return
  }

  await sendExistingAccountEmail({ callbackURL, user: unconfirmed.user })
}

export const restartUnconfirmedSignUp = createAuthMiddleware(async (ctx) => {
  const signUp = authZodSchemas.signUp.parse(ctx.body)
  const unconfirmed = authZodSchemas.unconfirmedAccount.safeParse(
    await ctx.context.internalAdapter.findUserByEmail(signUp.email, { includeAccounts: true }),
  )

  if (unconfirmed.success) {
    await ctx.context.runInBackgroundOrAwait(answerUnconfirmedSignUp({ context: ctx.context, signUp, unconfirmed: unconfirmed.data }))
  }
})

export const applyRepeatedSignUp = createAuthMiddleware(async (ctx) => {
  const { token } = authZodSchemas.verifyEmailQuery.parse(ctx.query)
  const bound = await ctx.context.internalAdapter.consumeVerificationValue(`${AUTH.REPEATED_SIGN_UP_PREFIX}${token}`)

  if (bound) {
    const { name, password, userId } = authZodSchemas.repeatedSignUpValue.parse(bound.value)
    const [accounts, user] = await Promise.all([
      ctx.context.internalAdapter.findAccounts(userId),
      ctx.context.internalAdapter.findUserById(userId),
    ])
    const unconfirmed = authZodSchemas.unconfirmedAccount.safeParse({ accounts, user })

    if (unconfirmed.success && (await holdsNothing({ context: ctx.context, unconfirmed: unconfirmed.data }))) {
      await ctx.context.internalAdapter.deleteAccounts(userId)
      await ctx.context.internalAdapter.linkAccount({ accountId: userId, password, providerId: AUTH.PROVIDER.CREDENTIAL, userId })
      await ctx.context.internalAdapter.updateUser(userId, { name })
    }
  }
})

const twoFactorPage = ({ baseURL, callbackURL }: { readonly baseURL: string; readonly callbackURL: string }): string => {
  const callback = new URL(callbackURL, baseURL)
  const locale = localeOfPath(callback.pathname)

  return `${localizePathname({ locale, pathname: ROUTES.AUTH.TWO_FACTOR })}${callback.search}`
}

export const challengeSocialSignIn = createAuthMiddleware(async (ctx) => {
  const signedIn = authZodSchemas.twoFactorSignIn.safeParse(ctx.context.newSession)

  if (signedIn.success) {
    const { session, user } = signedIn.data
    deleteSessionCookie(ctx, true)
    await ctx.context.internalAdapter.deleteSession(session.token)

    const identifier = `${AUTH.TWO_FACTOR_CHALLENGE.PREFIX}${generateRandomString(AUTH.CHALLENGE_ID_LENGTH)}`
    const expiresAt = new Date(Date.now() + AUTH.TWO_FACTOR_CHALLENGE.SECONDS * TIME.MILLISECONDS_PER_SECOND)
    await ctx.context.internalAdapter.createVerificationValue({ expiresAt, identifier, value: user.id })
    await ctx.context.internalAdapter.createVerificationValue({
      expiresAt,
      identifier: `${AUTH.TWO_FACTOR_CHALLENGE.ATTEMPTS_PREFIX}${identifier}`,
      value: AUTH.TWO_FACTOR_CHALLENGE.NO_ATTEMPTS,
    })
    const cookie = ctx.context.createAuthCookie(AUTH.TWO_FACTOR_CHALLENGE.COOKIE, { maxAge: AUTH.TWO_FACTOR_CHALLENGE.SECONDS })
    await ctx.setSignedCookie(cookie.name, identifier, ctx.context.secret, cookie.attributes)

    const callbackURL = authZodSchemas.location.parse(ctx.context.responseHeaders?.get("location"))
    throw ctx.redirect(twoFactorPage({ baseURL: ctx.context.baseURL, callbackURL }))
  }
})

export const endOtherSessionsOnTwoFactor = createAuthMiddleware(async (ctx) => {
  const turnedOn = authZodSchemas.twoFactorTurnedOn.safeParse(ctx.context)

  if (turnedOn.success) {
    const ended = await attemptAsync(() => endOtherSessions(turnedOn.data.newSession.session))

    if (ended.ok) {
      return
    }

    logger.error({ error: ended.error, event: LOG_EVENT.AUTH.OTHER_SESSIONS })
  }
})

export const isWriteRequest = ({ request }: Pick<HookEndpointContext, "request">): boolean =>
  (request?.method ?? HTTP.METHOD.GET) !== HTTP.METHOD.GET

export const ignoreShortcutCookiesOnWrites = createAuthMiddleware((ctx) => {
  const shortcuts = [
    ctx.context.authCookies.sessionData.name,
    ctx.context.createAuthCookie(AUTH.TWO_FACTOR_CHALLENGE.TRUSTED_DEVICE_COOKIE).name,
  ]
  const headers = new Headers(ctx.headers)
  const cookies = headers.get("cookie")?.split(AUTH.COOKIE_SEPARATOR) ?? []
  const kept = cookies.filter((cookie) => !shortcuts.some((name) => cookie.startsWith(`${name}=`) || cookie.startsWith(`${name}.`)))

  if (kept.length < cookies.length) {
    headers.set("cookie", kept.join("; "))
  }

  return Promise.resolve({ context: { headers } })
})

export const requireStaffTwoFactor = createAuthMiddleware(async (ctx) => {
  const session = authZodSchemas.staffSession.safeParse(await getSessionFromCtx(ctx, { disableCookieCache: true }))

  if (!session.success) {
    return
  }

  const { role, twoFactorEnabled } = session.data.user
  if (twoFactorEnabled !== true && hasPermission({ permission: { admin: ["access"] }, role })) {
    logSecurityEvent({
      country: requestCountry(ctx.headers),
      event: LOG_EVENT.SECURITY.PERMISSION_REFUSED,
      method: ctx.path,
      outcome: AUDIT_LOG.SECURITY_OUTCOME.REFUSED,
      reason: ERROR_CODES.TWO_FACTOR_NOT_ENABLED.code,
      userId: session.data.user.id,
    })

    throw APIError.from(HTTP.STATUS.FORBIDDEN, ERROR_CODES.TWO_FACTOR_NOT_ENABLED)
  }
})

export const changesRole = ({ body, path }: HookEndpointContext): boolean =>
  path === ROUTES.API.AUTH.ADMIN_SET_ROLE ||
  (path === ROUTES.API.AUTH.ADMIN_UPDATE_USER && authZodSchemas.updatedRole.safeParse(body).success)

export const refuseOwnRoleChange = createAuthMiddleware(async (ctx) => {
  const session = await getSessionFromCtx(ctx)

  if (session?.user.id === authZodSchemas.userTarget.parse(ctx.body).userId) {
    throw APIError.from(HTTP.STATUS.BAD_REQUEST, ERROR_CODES.YOU_CANNOT_CHANGE_YOUR_OWN_ROLE)
  }
})

export const takesAccess = (context: HookEndpointContext): boolean =>
  context.path === ROUTES.API.AUTH.ADMIN_BAN_USER || context.path === ROUTES.API.AUTH.ADMIN_REMOVE_USER || changesRole(context)

export const signOutAdminFirst = createAuthMiddleware(async (ctx) => {
  const caller = await getSessionFromCtx(ctx)

  if (caller) {
    await endAdminSessions({ callerSessionId: caller.session.id, userId: authZodSchemas.userTarget.parse(ctx.body).userId })
  }
})

export const refuseAdminDeletion = ({ role }: Pick<UserWithRole, "id" | "role">): Promise<void> => {
  if (role === AUTH.ROLE.ADMIN) {
    throw APIError.from(HTTP.STATUS.BAD_REQUEST, ERROR_CODES.YOU_CANNOT_REMOVE_YOURSELF)
  }

  return Promise.resolve()
}

export const requireVerifiedEmail = createAuthMiddleware(async (ctx) => {
  const session = await getSessionFromCtx(ctx, { disableCookieCache: isWriteRequest(ctx) })

  if (session?.user.emailVerified === false) {
    throw APIError.from(HTTP.STATUS.FORBIDDEN, ERROR_CODES.EMAIL_NOT_VERIFIED)
  }
})

const adminResetCallbackURL = (): string => ROUTES.AUTH.CALLBACK

const sendPasswordChangeNotice = async ({
  callbackURL = pageCallbackURL,
  recipient,
}: {
  readonly callbackURL?: () => string
  readonly recipient: Pick<User["select"], "email" | "name">
}): Promise<void> => {
  const sent = await attemptAsync(() => sendPasswordChangedEmail({ callbackURL: callbackURL(), user: recipient }))

  if (sent.ok) {
    return
  }

  logger.error({ error: sent.error, event: LOG_EVENT.AUTH.EMAIL })
}

export const notifyPasswordChange = createAuthMiddleware(async (ctx) => {
  const response = authZodSchemas.passwordChangeResponse.safeParse(ctx.context.returned)

  if (response.success) {
    await ctx.context.runInBackgroundOrAwait(sendPasswordChangeNotice({ recipient: response.data.user }))
  }
})

export const endSessionsAfterAdminPasswordReset = createAuthMiddleware(async (ctx) => {
  const reset = authZodSchemas.userTarget.safeParse(ctx.body)

  if (reset.success && authZodSchemas.adminPasswordResetResponse.safeParse(ctx.context.returned).success) {
    const target = await ctx.context.internalAdapter.findUserById(reset.data.userId)

    if (target) {
      await ctx.context.internalAdapter.deleteUserSessions(target.id)
      await ctx.context.runInBackgroundOrAwait(sendPasswordChangeNotice({ callbackURL: adminResetCallbackURL, recipient: target }))
    }
  }
})
