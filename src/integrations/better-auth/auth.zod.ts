import * as zod from "zod"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import { jsonZodSchemas } from "~/src/modules/_core/zod/json"
import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"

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

const errorCode = zod.object({ code: zod.coerce.string().toUpperCase() }).partial()

const errorFields = errorCode
  .extend({ body: errorCode, status: zod.union([zod.number(), zod.string()]), statusCode: zod.number() })
  .partial()

const linkedAccount = zod.object({ providerId: zod.string() })

const location = zod.string()

const passwordChange = zod.object({ newPassword: strictPassword })

const passwordChangeResponse = zod.object({ user: zod.object({ email: accountEmail, name: zod.string() }) })

const passwordOnlySession = zod.object({ user: zod.object({ twoFactorEnabled: zod.literal(false) }) })

const refusal = zod.object({ message: zod.enum([ERROR_CODES.FORBIDDEN.code, ERROR_CODES.UNAUTHORIZED.code]) })

const repeatedSignUp = zod.object({ name: zod.string(), password: zod.string(), userId: zod.string() })

const repeatedSignUpValue = jsonZodSchemas.text().pipe(repeatedSignUp)

const role = zod.enum(AUTH.ROLES)

const userTarget = zod.object({ userId: zod.string() })

const requestBodies: Readonly<Record<string, zod.ZodType>> = {
  [ROUTES.API.AUTH.ADMIN_BAN_USER]: userTarget,
  [ROUTES.API.AUTH.ADMIN_CREATE_USER]: zod.object({
    data: zod.object({ role: role.optional(), twoFactorEnabled: zod.never().optional() }).optional(),
    email,
    name,
    password: strictPassword,
    role: role.optional(),
  }),
  [ROUTES.API.AUTH.ADMIN_REMOVE_USER]: userTarget,
  [ROUTES.API.AUTH.ADMIN_SET_ROLE]: zod.object({ role, userId: zod.string() }),
  [ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.ADMIN_UPDATE_USER]: zod.object({
    data: zod.object({
      email: email.optional(),
      image: imageUrl.nullish(),
      name: name.optional(),
      role: role.optional(),
      twoFactorEnabled: zod.never().optional(),
    }),
    userId: zod.string(),
  }),
  [ROUTES.API.AUTH.CHANGE_EMAIL]: zod.object({ newEmail: email }),
  [ROUTES.API.AUTH.CHANGE_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.RESET_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.SET_PASSWORD]: passwordChange,
  [ROUTES.API.AUTH.SIGN_UP_EMAIL]: zod.object({
    email,
    image: imageUrl.optional(),
    name,
    password: strictPassword,
  }),
  [ROUTES.API.AUTH.UPDATE_USER]: zod.object({ image: imageUrl.nullish(), name: name.optional() }),
}

const signUp = zod.object({ callbackURL: zod.string().optional(), email, name: zod.string(), password: zod.string() })

const signUpCallback = zod.object({ callbackURL: zod.string() })

const staffSession = zod.object({
  user: zod.object({ id: zod.string(), role: zod.string().nullish(), twoFactorEnabled: zod.boolean().nullish() }),
})

const twoFactorSignIn = zod.object({
  session: zod.object({ id: zod.string(), token: zod.string(), userId: zod.string() }),
  user: zod.object({ id: zod.string(), twoFactorEnabled: zod.literal(true) }),
})

const twoFactorTurnedOn = zod.object({ newSession: twoFactorSignIn, session: passwordOnlySession })

const unconfirmedAccount = zod.object({
  accounts: zod.array(linkedAccount),
  user: zod.object({
    email: accountEmail,
    emailVerified: zod.literal(false),
    id: zod.string(),
    name: zod.string(),
    role: zod.string().nullish(),
    twoFactorEnabled: zod.boolean().nullish(),
  }),
})

const updatedRole = zod.object({ data: zod.object({ role }) })

const verifyEmailQuery = zod.object({ token: zod.string() })

export const authZodSchemas = {
  accountEmail,
  adminPasswordResetResponse,
  app,
  authSearch,
  callbackPath,
  clientFile,
  email,
  emailForm,
  emailParam,
  errorFields,
  imageUrl,
  location,
  name,
  passwordChangeResponse,
  refusal,
  repeatedSignUp,
  repeatedSignUpValue,
  requestBodies,
  role,
  settingsSearch,
  signInPassword,
  signUp,
  signUpCallback,
  staffSession,
  strictPassword,
  tokenSearch,
  twoFactorSignIn,
  twoFactorTurnedOn,
  unconfirmedAccount,
  updatedRole,
  userTarget,
  verifyEmailQuery,
}
