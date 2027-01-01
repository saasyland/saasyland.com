import * as zod from "zod"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { jsonZodSchemas } from "~/src/modules/_core/zod/json"
import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"
import { USER } from "~/src/modules/user/user.constants"

import { ROUTES } from "~/src/routes"

const callbackPath = zod.string().regex(AUTH.INTERNAL_PATH_PATTERN)

const authSearch = zod.object({
  redirect: searchParamsZodSchemas.param(callbackPath),
})

const tokenSearch = zod.object({ token: searchParamsZodSchemas.text() })

const settingsSearch = zod.object({
  error: searchParamsZodSchemas.text(),
  tab: searchParamsZodSchemas.choice({ choices: Object.values(SETTINGS.TAB), fallback: SETTINGS.TAB.PROFILE }),
})

const email = zod.email({ error: "emailInvalid" }).max(AUTH.LIMITS.emailMaxLength, {
  error: "emailMaxLength",
})

const emailParam = searchParamsZodSchemas.param(zod.string().trim().pipe(email))

const accountEmail = zod.email({ pattern: zod.regexes.unicodeEmail })

const AVATAR_HOSTS: ReadonlySet<string> = new Set(Object.values(AUTH.OAUTH.CLIENTS).map(({ avatarHost }) => avatarHost))

const imageUrl = zod
  .url({ protocol: /^https$/u })
  .max(AUTH.IMAGE_URL_MAX_LENGTH)
  .refine((url) => AVATAR_HOSTS.has(URL.parse(url)?.hostname ?? ""))

const name = zod.string().min(ZOD_FIELDS.MIN_LENGTH, { error: "nameRequired" }).max(AUTH.LIMITS.nameMaxLength, { error: "nameMaxLength" })

const signInPassword = zod.string().min(ZOD_FIELDS.MIN_LENGTH, { error: "passwordRequired" })

const strictPassword = zod
  .string()
  .min(ZOD_FIELDS.MIN_LENGTH, { error: "passwordRequired" })
  .min(AUTH.LIMITS.passwordMinLength, { error: "passwordMinLength" })
  .max(AUTH.LIMITS.passwordMaxLength, { error: "passwordMaxLength" })

const emailForm = zod.object({
  email,
})

const adminPasswordResetResponse = zod.object({ status: zod.literal(true) })

const app = zod
  .object({ client_id: zod.string(), client_secret: zod.string() })
  .transform((credentials) => ({ clientId: credentials.client_id, clientSecret: credentials.client_secret }))

const clientId = zod.string().regex(AUTH.OAUTH.CLIENTS[AUTH.PROVIDER.GOOGLE].clientIdFormat)

const redirectUris = zod.array(zod.string()).default([])

const clientFile = zod.object({
  web: zod.object({ client_id: clientId, client_secret: zod.string(), redirect_uris: redirectUris }),
})

const failure = zod.object({ code: zod.string(), status: zod.number() }).partial()

const location = zod.string()

const passwordChange = zod.object({ newPassword: strictPassword })

const passwordChangeResponse = zod.object({ user: zod.object({ email: accountEmail, name: zod.string() }) })

const passwordOnlySession = zod.object({ user: zod.object({ twoFactorEnabled: zod.literal(false) }) })

const repeatedSignUp = zod.object({ name: zod.string(), password: zod.string(), userId: zod.string() })

const repeatedSignUpValue = jsonZodSchemas.text().pipe(repeatedSignUp)

const role = zod.enum(AUTH.ROLES)

const userTarget = zod.object({ userId: fieldsZodSchemas.id })

const banReason = zod.string().max(USER.BAN_REASON_MAX_LENGTH)

const backupCode = zod
  .string()
  .min(AUTH.LIMITS.backupCodeMinLength, { error: "backupCodeRequired" })
  .max(AUTH.LIMITS.backupCodeMaxLength, { error: "backupCodeMaxLength" })

const twoFactorCode = zod
  .string()
  .min(AUTH.LIMITS.twoFactorCodeLength, { error: "twoFactorCodeRequired" })
  .max(AUTH.LIMITS.twoFactorCodeLength, { error: "twoFactorCodeLength" })

const linkToken = zod.string().min(ZOD_FIELDS.MIN_LENGTH, { error: "tokenRequired" })

const passwordCheck = zod.object({ password: signInPassword })

const requestBodies: Readonly<Record<string, zod.ZodType>> = {
  [ROUTES.API.AUTH.ADMIN_BAN_USER]: userTarget.extend({ banExpiresIn: zod.int().positive().optional(), banReason: banReason.optional() }),
  [ROUTES.API.AUTH.ADMIN_CREATE_USER]: zod.object({
    data: zod.strictObject({ emailVerified: zod.literal(true) }).optional(),
    email,
    name,
    password: strictPassword,
    role: role.optional(),
  }),
  [ROUTES.API.AUTH.ADMIN_IMPERSONATE_USER]: userTarget,
  [ROUTES.API.AUTH.ADMIN_REMOVE_USER]: userTarget,
  [ROUTES.API.AUTH.ADMIN_REVOKE_USER_SESSIONS]: userTarget,
  [ROUTES.API.AUTH.ADMIN_SET_ROLE]: userTarget.extend({ role }),
  [ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD]: passwordChange.extend(userTarget.shape),
  [ROUTES.API.AUTH.ADMIN_UNBAN_USER]: userTarget,
  [ROUTES.API.AUTH.ADMIN_UPDATE_USER]: userTarget.extend({
    data: zod.strictObject({ name }),
  }),
  [ROUTES.API.AUTH.CHANGE_EMAIL]: zod.object({ callbackURL: callbackPath.optional(), newEmail: email }),
  [ROUTES.API.AUTH.CHANGE_PASSWORD]: passwordChange.extend({ currentPassword: signInPassword }),
  [ROUTES.API.AUTH.DELETE_USER]: zod.object({ callbackURL: callbackPath, password: signInPassword, token: linkToken }).partial(),
  [ROUTES.API.AUTH.REQUEST_PASSWORD_RESET]: emailForm.extend({ redirectTo: callbackPath.optional() }),
  [ROUTES.API.AUTH.RESET_PASSWORD]: passwordChange.extend({ token: linkToken }),
  [ROUTES.API.AUTH.SEND_VERIFICATION_EMAIL]: emailForm.extend({ callbackURL: callbackPath.optional() }),
  [ROUTES.API.AUTH.SET_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.SIGN_UP_EMAIL]: zod.object({
    callbackURL: callbackPath.optional(),
    email,
    image: imageUrl.optional(),
    name,
    password: strictPassword,
  }),
  [ROUTES.API.AUTH.TWO_FACTOR_DISABLE]: passwordCheck,
  [ROUTES.API.AUTH.TWO_FACTOR_ENABLE]: passwordCheck,
  [ROUTES.API.AUTH.TWO_FACTOR_GENERATE_BACKUP_CODES]: passwordCheck,
  [ROUTES.API.AUTH.TWO_FACTOR_VERIFY_BACKUP_CODE]: zod.object({ code: backupCode }),
  [ROUTES.API.AUTH.TWO_FACTOR_VERIFY_TOTP]: zod.object({ code: twoFactorCode }),
  [ROUTES.API.AUTH.UNLINK_ACCOUNT]: zod.object({ accountId: fieldsZodSchemas.id }),
  [ROUTES.API.AUTH.UPDATE_USER]: zod.object({ image: imageUrl.nullish(), name: name.optional() }),
}

const signUp = zod.object({ callbackURL: zod.string().optional(), email, name: zod.string(), password: zod.string() })

const staffSession = zod.object({
  user: zod.object({ id: zod.string(), role: zod.string().nullish(), twoFactorEnabled: zod.boolean().nullish() }),
})

const twoFactorSignIn = zod.object({
  session: zod.object({ id: zod.string(), token: zod.string(), userId: zod.string() }),
  user: zod.object({ id: zod.string(), twoFactorEnabled: zod.literal(true) }),
})

const twoFactorTurnedOn = zod.object({ newSession: twoFactorSignIn, session: passwordOnlySession })

const passwordAccount = zod.object({ providerId: zod.literal(AUTH.PROVIDER.CREDENTIAL) })

const unconfirmedAccount = zod.object({
  accounts: zod.tuple([passwordAccount]),
  user: zod.object({
    emailVerified: zod.literal(false),
    role: zod.literal(AUTH.DEFAULT_ROLE),
    twoFactorEnabled: zod.literal(false).nullish(),
  }),
})

const verifyEmailQuery = zod.object({ token: zod.string() })

export const authZodSchemas = {
  accountEmail,
  adminPasswordResetResponse,
  app,
  authSearch,
  backupCode,
  banReason,
  callbackPath,
  clientFile,
  email,
  emailForm,
  emailParam,
  failure,
  imageUrl,
  linkToken,
  location,
  name,
  passwordChangeResponse,
  repeatedSignUp,
  repeatedSignUpValue,
  requestBodies,
  role,
  settingsSearch,
  signInPassword,
  signUp,
  staffSession,
  strictPassword,
  tokenSearch,
  twoFactorCode,
  twoFactorSignIn,
  twoFactorTurnedOn,
  unconfirmedAccount,
  userTarget,
  verifyEmailQuery,
}
