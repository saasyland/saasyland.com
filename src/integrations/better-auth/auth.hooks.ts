import "@tanstack/react-start/server-only"

import type { AuthContext, HookEndpointContext } from "better-auth"
import { APIError, createAuthMiddleware, createEmailVerificationToken, getSessionFromCtx } from "better-auth/api"
import { deleteSessionCookie } from "better-auth/cookies"
import { generateRandomString } from "better-auth/crypto"
import { eq } from "drizzle-orm"
import * as zod from "zod"

import { ROLE_VALUES, hasPermission } from "~/src/integrations/better-auth/auth.access"
import { pageCallbackURL } from "~/src/integrations/better-auth/auth.callbacks"
import { AUTH_PROVIDER, EMAIL_LINK_LIFETIME_SECONDS, TWO_FACTOR_CHALLENGE } from "~/src/integrations/better-auth/auth.constants"
import { OWN_ROLE_CHANGE } from "~/src/integrations/better-auth/auth.errors"
import { emailSchema, imageUrlSchema, nameSchema, strictPasswordSchema } from "~/src/integrations/better-auth/auth.zod"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { localeOfPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { HTTP_METHOD } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { sendExistingAccountEmail } from "~/src/modules/account/use-cases/send-existing-account-email"
import { sendPasswordChangedEmail } from "~/src/modules/account/use-cases/send-password-changed-email"
import { SECURITY_OUTCOME } from "~/src/modules/audit-log/audit-log.constants"
import { logSecurityEvent } from "~/src/modules/audit-log/audit-log.security"
import { license } from "~/src/modules/license/license.schema"
import { order } from "~/src/modules/order/order.schema"
import { endOtherSessions } from "~/src/modules/session/use-cases/end-other-sessions"
import { subscription } from "~/src/modules/subscription/subscription.schema"
import { sendRepeatedSignUpEmail } from "~/src/modules/verification/use-cases/send-repeated-sign-up-email"

import { logger } from "~/src/lib/logger"
import { attemptAsync } from "~/src/lib/result"

import { ROUTES } from "~/src/routes"

const passwordChange = zod.object({ newPassword: strictPasswordSchema })

const roleSchema = zod.enum(ROLE_VALUES)

const INPUT_POLICY: Readonly<Record<string, zod.ZodType>> = {
  [ROUTES.API.AUTH.ADMIN_CREATE_USER]: zod.object({
    data: zod.object({ role: roleSchema.optional(), twoFactorEnabled: zod.never().optional() }).optional(),
    email: emailSchema,
    name: nameSchema,
    password: strictPasswordSchema,
    role: roleSchema.optional(),
  }),
  [ROUTES.API.AUTH.ADMIN_SET_ROLE]: zod.object({ role: roleSchema, userId: zod.string() }),
  [ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.ADMIN_UPDATE_USER]: zod.object({
    data: zod.object({
      email: emailSchema.optional(),
      image: imageUrlSchema.nullish(),
      name: nameSchema.optional(),
      role: roleSchema.optional(),
      twoFactorEnabled: zod.never().optional(),
    }),
    userId: zod.string(),
  }),
  [ROUTES.API.AUTH.CHANGE_EMAIL]: zod.object({ newEmail: emailSchema }),
  [ROUTES.API.AUTH.CHANGE_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.RESET_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.SET_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.SIGN_UP_EMAIL]: zod.object({
    email: emailSchema,
    image: imageUrlSchema.optional(),
    name: nameSchema,
    password: strictPasswordSchema,
  }),
  [ROUTES.API.AUTH.UPDATE_USER]: zod.object({ image: imageUrlSchema.nullish(), name: nameSchema.optional() }),
}

const staffSessionSchema = zod.object({
  user: zod.object({ id: zod.string(), role: zod.string().nullish(), twoFactorEnabled: zod.boolean().nullish() }),
})

const signUpSchema = zod.object({ callbackURL: zod.string().optional(), email: zod.string(), name: zod.string(), password: zod.string() })

const linkedAccountSchema = zod.object({ providerId: zod.string() })

const unconfirmedAccountSchema = zod.object({
  accounts: zod.array(linkedAccountSchema),
  user: zod.object({
    email: zod.string(),
    emailVerified: zod.literal(false),
    id: zod.string(),
    name: zod.string(),
    role: zod.string().nullish(),
    twoFactorEnabled: zod.boolean().nullish(),
  }),
})

type UnconfirmedAccount = zod.infer<typeof unconfirmedAccountSchema>

const REPEATED_SIGN_UP_PREFIX = "repeated-sign-up:"

const repeatedSignUpSchema = zod.object({ name: zod.string(), password: zod.string(), userId: zod.string() })

const repeatedSignUpValueSchema = zod
  .string()
  .transform((value): unknown => JSON.parse(value))
  .pipe(repeatedSignUpSchema)

const verifyEmailQuerySchema = zod.object({ token: zod.string() })

const passwordChangeResponseSchema = zod.object({ user: zod.object({ email: zod.string(), name: zod.string() }) })

const adminPasswordResetSchema = zod.object({ userId: zod.string() })

const twoFactorSignInSchema = zod.object({
  session: zod.object({ id: zod.string(), token: zod.string(), userId: zod.string() }),
  user: zod.object({ id: zod.string(), twoFactorEnabled: zod.literal(true) }),
})

const passwordOnlySessionSchema = zod.object({ user: zod.object({ twoFactorEnabled: zod.literal(false) }) })

const twoFactorTurnedOnSchema = zod.object({ newSession: twoFactorSignInSchema, session: passwordOnlySessionSchema })

const redirectSchema = zod.string()

const CHALLENGE_ID_LENGTH = 20

const adminPasswordResetResponseSchema = zod.object({ status: zod.literal(true) })

const roleTargetSchema = zod.object({ userId: zod.string() })

const updatedRoleSchema = zod.object({ data: zod.object({ role: roleSchema }) })

export const enforceInputPolicy = createAuthMiddleware(async ({ body, path }) => {
  const result = await INPUT_POLICY[path]?.safeParseAsync(body)

  if (result?.success === false) {
    throw APIError.from("BAD_REQUEST", { code: "VALIDATION_ERROR", message: "The request does not meet the input policy" })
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
    accounts.some(({ providerId }) => providerId !== AUTH_PROVIDER.CREDENTIAL)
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
  readonly signUp: zod.infer<typeof signUpSchema>
  readonly user: UnconfirmedAccount["user"]
}): Promise<void> => {
  const token = await createEmailVerificationToken(context.secret, user.email, undefined, EMAIL_LINK_LIFETIME_SECONDS, {
    jti: crypto.randomUUID(),
    userId: user.id,
  })
  const bound: zod.infer<typeof repeatedSignUpSchema> = {
    name: signUp.name,
    password: await context.password.hash(signUp.password),
    userId: user.id,
  }
  await context.internalAdapter.createVerificationValue({
    expiresAt: new Date(Date.now() + EMAIL_LINK_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND),
    identifier: `${REPEATED_SIGN_UP_PREFIX}${token}`,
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
  readonly signUp: zod.infer<typeof signUpSchema>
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
  const signUp = signUpSchema.parse(ctx.body)
  const unconfirmed = unconfirmedAccountSchema.safeParse(
    await ctx.context.internalAdapter.findUserByEmail(signUp.email, { includeAccounts: true }),
  )

  if (unconfirmed.success) {
    await ctx.context.runInBackgroundOrAwait(answerUnconfirmedSignUp({ context: ctx.context, signUp, unconfirmed: unconfirmed.data }))
  }
})

export const applyRepeatedSignUp = createAuthMiddleware(async (ctx) => {
  const { token } = verifyEmailQuerySchema.parse(ctx.query)
  const bound = await ctx.context.internalAdapter.consumeVerificationValue(`${REPEATED_SIGN_UP_PREFIX}${token}`)

  if (bound) {
    const { name, password, userId } = repeatedSignUpValueSchema.parse(bound.value)
    const [accounts, user] = await Promise.all([
      ctx.context.internalAdapter.findAccounts(userId),
      ctx.context.internalAdapter.findUserById(userId),
    ])
    const unconfirmed = unconfirmedAccountSchema.safeParse({ accounts, user })

    if (unconfirmed.success && (await holdsNothing({ context: ctx.context, unconfirmed: unconfirmed.data }))) {
      await ctx.context.internalAdapter.deleteAccounts(userId)
      await ctx.context.internalAdapter.linkAccount({ accountId: userId, password, providerId: AUTH_PROVIDER.CREDENTIAL, userId })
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
  const signedIn = twoFactorSignInSchema.safeParse(ctx.context.newSession)

  if (signedIn.success) {
    const { session, user } = signedIn.data
    deleteSessionCookie(ctx, true)
    await ctx.context.internalAdapter.deleteSession(session.token)

    const identifier = `${TWO_FACTOR_CHALLENGE.PREFIX}${generateRandomString(CHALLENGE_ID_LENGTH)}`
    const expiresAt = new Date(Date.now() + TWO_FACTOR_CHALLENGE.SECONDS * MILLISECONDS_PER_SECOND)
    await ctx.context.internalAdapter.createVerificationValue({ expiresAt, identifier, value: user.id })
    await ctx.context.internalAdapter.createVerificationValue({
      expiresAt,
      identifier: `${TWO_FACTOR_CHALLENGE.ATTEMPTS_PREFIX}${identifier}`,
      value: TWO_FACTOR_CHALLENGE.NO_ATTEMPTS,
    })
    const cookie = ctx.context.createAuthCookie(TWO_FACTOR_CHALLENGE.COOKIE, { maxAge: TWO_FACTOR_CHALLENGE.SECONDS })
    await ctx.setSignedCookie(cookie.name, identifier, ctx.context.secret, cookie.attributes)

    const callbackURL = redirectSchema.parse(ctx.context.responseHeaders?.get("location"))
    throw ctx.redirect(twoFactorPage({ baseURL: ctx.context.baseURL, callbackURL }))
  }
})

export const endOtherSessionsOnTwoFactor = createAuthMiddleware(async (ctx) => {
  const turnedOn = twoFactorTurnedOnSchema.safeParse(ctx.context)

  if (turnedOn.success) {
    const ended = await attemptAsync(() => endOtherSessions(turnedOn.data.newSession.session))

    if (ended.ok) {
      return
    }

    logger.error({ error: ended.error, event: LOG_EVENT.AUTH.OTHER_SESSIONS })
  }
})

export const isWriteRequest = ({ request }: { readonly request?: Request | undefined }): boolean =>
  (request?.method ?? HTTP_METHOD.GET) !== HTTP_METHOD.GET

const COOKIE_SEPARATOR = /;\s*/u

export const ignoreShortcutCookiesOnWrites = createAuthMiddleware((ctx) => {
  const shortcuts = [
    ctx.context.authCookies.sessionData.name,
    ctx.context.createAuthCookie(TWO_FACTOR_CHALLENGE.TRUSTED_DEVICE_COOKIE).name,
  ]
  const headers = new Headers(ctx.headers)
  const cookies = headers.get("cookie")?.split(COOKIE_SEPARATOR) ?? []
  const kept = cookies.filter((cookie) => !shortcuts.some((name) => cookie.startsWith(`${name}=`) || cookie.startsWith(`${name}.`)))

  if (kept.length < cookies.length) {
    headers.set("cookie", kept.join("; "))
  }

  return Promise.resolve({ context: { headers } })
})

export const requireStaffTwoFactor = createAuthMiddleware(async (ctx) => {
  const session = staffSessionSchema.safeParse(await getSessionFromCtx(ctx, { disableCookieCache: true }))

  if (!session.success) {
    return
  }

  const { role, twoFactorEnabled } = session.data.user
  if (twoFactorEnabled !== true && hasPermission({ permission: { admin: ["access"] }, role })) {
    logSecurityEvent({
      country: requestCountry(ctx.headers),
      event: LOG_EVENT.SECURITY.PERMISSION_REFUSED,
      method: ctx.path,
      outcome: SECURITY_OUTCOME.REFUSED,
      reason: ERROR_CODES.TWO_FACTOR_REQUIRED,
      userId: session.data.user.id,
    })

    throw APIError.from("FORBIDDEN", {
      code: ERROR_CODES.TWO_FACTOR_REQUIRED,
      message: "Turn on two-factor authentication before you use the admin console",
    })
  }
})

export const changesRole = ({ body, path }: HookEndpointContext): boolean =>
  path === ROUTES.API.AUTH.ADMIN_SET_ROLE || (path === ROUTES.API.AUTH.ADMIN_UPDATE_USER && updatedRoleSchema.safeParse(body).success)

export const refuseOwnRoleChange = createAuthMiddleware(async (ctx) => {
  const session = await getSessionFromCtx(ctx)

  if (session?.user.id === roleTargetSchema.parse(ctx.body).userId) {
    throw APIError.from("BAD_REQUEST", OWN_ROLE_CHANGE)
  }
})

export const requireVerifiedEmail = createAuthMiddleware(async (ctx) => {
  const session = await getSessionFromCtx(ctx, { disableCookieCache: isWriteRequest(ctx) })

  if (session?.user.emailVerified === false) {
    throw APIError.from("FORBIDDEN", { code: "EMAIL_NOT_VERIFIED", message: "Confirm the email address of this account first" })
  }
})

interface PasswordChangeRecipient {
  readonly email: string
  readonly name: string
}

const adminResetCallbackURL = (): string => ROUTES.AUTH.CALLBACK

const sendPasswordChangeNotice = async ({
  callbackURL = pageCallbackURL,
  recipient,
}: {
  readonly callbackURL?: () => string
  readonly recipient: PasswordChangeRecipient
}): Promise<void> => {
  const sent = await attemptAsync(() => sendPasswordChangedEmail({ callbackURL: callbackURL(), user: recipient }))

  if (sent.ok) {
    return
  }

  logger.error({ error: sent.error, event: LOG_EVENT.AUTH.EMAIL })
}

export const notifyPasswordChange = createAuthMiddleware(async (ctx) => {
  const response = passwordChangeResponseSchema.safeParse(ctx.context.returned)

  if (response.success) {
    await ctx.context.runInBackgroundOrAwait(sendPasswordChangeNotice({ recipient: response.data.user }))
  }
})

export const endSessionsAfterAdminPasswordReset = createAuthMiddleware(async (ctx) => {
  const reset = adminPasswordResetSchema.safeParse(ctx.body)

  if (reset.success && adminPasswordResetResponseSchema.safeParse(ctx.context.returned).success) {
    const target = await ctx.context.internalAdapter.findUserById(reset.data.userId)

    if (target) {
      await ctx.context.internalAdapter.deleteUserSessions(target.id)
      await ctx.context.runInBackgroundOrAwait(sendPasswordChangeNotice({ callbackURL: adminResetCallbackURL, recipient: target }))
    }
  }
})
