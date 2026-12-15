import "@tanstack/react-start/server-only"

import type { HookEndpointContext } from "better-auth"
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api"
import { deleteSessionCookie } from "better-auth/cookies"
import { generateRandomString } from "better-auth/crypto"
import * as zod from "zod"

import { STAFF_PERMISSION, hasPermission, lacksStaffTwoFactor } from "~/src/integrations/better-auth/auth.access"
import { pageCallbackURL } from "~/src/integrations/better-auth/auth.callbacks"
import { AUTH_PROVIDER, TRUSTED_DEVICE, TWO_FACTOR_CHALLENGE } from "~/src/integrations/better-auth/auth.constants"
import { OWN_ROLE_CHANGE } from "~/src/integrations/better-auth/auth.errors"
import { ROLE_VALUES } from "~/src/integrations/better-auth/auth.roles"
import { emailSchema, imageUrlSchema, nameSchema, strictPasswordSchema } from "~/src/integrations/better-auth/auth.zod"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { extractLocaleFromPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { sendPasswordChangedEmail } from "~/src/modules/account/use-cases/send-password-changed-email"

import { MILLISECONDS_PER_SECOND } from "~/src/lib/duration"

import { ROUTES } from "~/src/routes"

const passwordChange = zod.object({ newPassword: strictPasswordSchema })

const roleSchema = zod.enum(ROLE_VALUES)

const INPUT_POLICY: Readonly<Record<string, zod.ZodType>> = {
  [ROUTES.API.AUTH.ADMIN_CREATE_USER]: zod.object({
    data: zod.object({ role: roleSchema.optional() }).optional(),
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

const staffSessionSchema = zod.object({ user: zod.object({ role: zod.string().nullish(), twoFactorEnabled: zod.boolean().nullish() }) })

const signUpSchema = zod.object({ email: zod.string(), name: zod.string(), password: zod.string() })

const pendingHolderSchema = zod.object({ emailVerified: zod.literal(false), id: zod.string(), role: zod.string().nullish() })

const TWO_FACTOR_MODEL = "twoFactor"

const passwordChangeResponseSchema = zod.object({ user: zod.object({ email: zod.string(), name: zod.string() }) })

const adminPasswordResetSchema = zod.object({ userId: zod.string() })

const twoFactorSignInSchema = zod.object({
  session: zod.object({ token: zod.string() }),
  user: zod.object({ id: zod.string(), twoFactorEnabled: zod.literal(true) }),
})

const redirectSchema = zod.string()

const emailSignInSchema = zod.object({ email: zod.string() })

const accountRoleSchema = zod.object({ user: zod.object({ role: zod.string().nullish() }) })

const trustedDeviceSchema = zod
  .string()
  .includes(TRUSTED_DEVICE.SEPARATOR)
  .transform((cookie) => cookie.slice(cookie.indexOf(TRUSTED_DEVICE.SEPARATOR) + TRUSTED_DEVICE.SEPARATOR.length))

const CHALLENGE_ID_LENGTH = 20

const adminPasswordResetResponseSchema = zod.object({ status: zod.literal(true) })

const roleTargetSchema = zod.object({ userId: zod.string() })

const openedSessionSchema = zod.object({ session: zod.object({ token: zod.string() }), user: zod.object({ id: zod.string() }) })

const twoFactorOffSchema = zod.object({ user: zod.object({ twoFactorEnabled: zod.literal(false) }) })

const twoFactorTurnedOnSchema = zod.object({ newSession: openedSessionSchema, session: twoFactorOffSchema })

const updatedRoleSchema = zod.object({ data: zod.object({ role: roleSchema }) })

export const enforceInputPolicy = createAuthMiddleware(async ({ body, path }) => {
  const result = await INPUT_POLICY[path]?.safeParseAsync(body)

  if (result?.success === false) {
    throw APIError.from("BAD_REQUEST", { code: "VALIDATION_ERROR", message: "The request does not meet the input policy" })
  }
})

export const restartUnconfirmedSignUp = createAuthMiddleware(async (ctx) => {
  const signUp = signUpSchema.parse(ctx.body)
  const existing = await ctx.context.internalAdapter.findUserByEmail(signUp.email)
  const holder = pendingHolderSchema.safeParse(existing?.user)

  if (!holder.success || hasPermission({ permission: STAFF_PERMISSION, role: holder.data.role })) {
    return
  }

  const { id } = holder.data
  const password = await ctx.context.password.hash(signUp.password)
  await ctx.context.internalAdapter.deleteUserSessions(id)
  await ctx.context.internalAdapter.deleteAccounts(id)
  await ctx.context.adapter.deleteMany({ model: TWO_FACTOR_MODEL, where: [{ field: "userId", value: id }] })
  await ctx.context.internalAdapter.linkAccount({ accountId: id, password, providerId: AUTH_PROVIDER.CREDENTIAL, userId: id })
  await ctx.context.internalAdapter.updateUser(id, { name: signUp.name, twoFactorEnabled: false })
})

const twoFactorPage = (callbackURL: string, baseURL: string): string => {
  const callback = new URL(callbackURL, baseURL)
  const locale = extractLocaleFromPath(callback.pathname) ?? I18N.DEFAULT_LOCALE

  return `${localizePathname({ locale, pathname: ROUTES.AUTH.TWO_FACTOR })}${callback.search}`
}

export const challengeSocialSignIn = createAuthMiddleware(async (ctx) => {
  const signedIn = twoFactorSignInSchema.safeParse(ctx.context.newSession)

  if (!signedIn.success) {
    return
  }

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
  throw ctx.redirect(twoFactorPage(callbackURL, ctx.context.baseURL))
})

export const isWriteRequest = ({ request }: { readonly request?: Request | undefined }): boolean =>
  request !== undefined && request.method !== "GET"

const COOKIE_SEPARATOR = /;\s*/u

export const ignoreCookieCacheOnWrites = createAuthMiddleware((ctx) => {
  const { name } = ctx.context.authCookies.sessionData
  const headers = new Headers(ctx.headers)
  const cookies = headers.get("cookie")?.split(COOKIE_SEPARATOR) ?? []
  const kept = cookies.filter((cookie) => !cookie.startsWith(`${name}=`) && !cookie.startsWith(`${name}.`))

  if (kept.length < cookies.length) {
    headers.set("cookie", kept.join("; "))
  }

  return Promise.resolve({ context: { headers } })
})

export const requireStaffTwoFactor = createAuthMiddleware(async (ctx) => {
  const session = staffSessionSchema.safeParse(await getSessionFromCtx(ctx, { disableCookieCache: true }))

  if (session.success && lacksStaffTwoFactor(session.data.user)) {
    throw APIError.from("FORBIDDEN", {
      code: ERROR_CODES.TWO_FACTOR_REQUIRED,
      message: "Turn on two-factor authentication before you use the admin console",
    })
  }
})

export const endOtherSessionsOnTwoFactor = createAuthMiddleware(async (ctx) => {
  const turnedOn = twoFactorTurnedOnSchema.safeParse(ctx.context)

  if (!turnedOn.success) {
    return
  }

  const { session, user } = turnedOn.data.newSession
  const sessions = await ctx.context.internalAdapter.listSessions(user.id)
  await ctx.context.internalAdapter.deleteSessions(sessions.map(({ token }) => token).filter((token) => token !== session.token))
})

export const forgetStaffTrustedDevice = createAuthMiddleware(async (ctx) => {
  const signIn = emailSignInSchema.safeParse(ctx.body)

  if (!signIn.success) {
    return
  }

  const account = accountRoleSchema.safeParse(await ctx.context.internalAdapter.findUserByEmail(signIn.data.email))

  if (!account.success || !hasPermission({ permission: STAFF_PERMISSION, role: account.data.user.role })) {
    return
  }

  const { name } = ctx.context.createAuthCookie(TRUSTED_DEVICE.COOKIE)
  const trusted = trustedDeviceSchema.safeParse(await ctx.getSignedCookie(name, ctx.context.secret))

  if (trusted.success) {
    await ctx.context.internalAdapter.deleteVerificationByIdentifier(trusted.data)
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

const sendPasswordChangeNotice = async (recipient: PasswordChangeRecipient, callbackURL = pageCallbackURL): Promise<void> => {
  try {
    await sendPasswordChangedEmail({ callbackURL: callbackURL(), user: recipient })
  } catch (error) {
    console.error("[email] the password change notice could not be sent", error)
  }
}

export const notifyPasswordChange = createAuthMiddleware(async (ctx) => {
  const response = passwordChangeResponseSchema.safeParse(ctx.context.returned)

  if (!response.success) {
    return
  }

  await ctx.context.runInBackgroundOrAwait(sendPasswordChangeNotice(response.data.user))
})

export const endSessionsAfterAdminPasswordReset = createAuthMiddleware(async (ctx) => {
  const reset = adminPasswordResetSchema.safeParse(ctx.body)

  if (!reset.success || !adminPasswordResetResponseSchema.safeParse(ctx.context.returned).success) {
    return
  }

  const target = await ctx.context.internalAdapter.findUserById(reset.data.userId)

  if (target === null) {
    return
  }

  await ctx.context.internalAdapter.deleteUserSessions(target.id)
  await ctx.context.runInBackgroundOrAwait(sendPasswordChangeNotice(target, adminResetCallbackURL))
})
