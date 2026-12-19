import * as zod from "zod"

import {
  EMAIL_MAX_LENGTH,
  IMAGE_URL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "~/src/integrations/better-auth/auth.constants"

import { MIN_FIELD_LENGTH } from "~/src/modules/_core/constants/zod-fields"

import { OAUTH_CLIENTS, SETTINGS_TAB, SETTINGS_TABS } from "~/src/data/auth"

import { searchChoice, searchParam, searchText } from "~/src/lib/search-params"

const INTERNAL_PATH_PATTERN = /^\/(?![/\\])[^\p{Cc}\\]*$/u

export const callbackPathSchema = zod.string().regex(INTERNAL_PATH_PATTERN)

export const authSearchSchema = zod.object({
  redirect: searchParam(callbackPathSchema),
})

export type AuthSearch = zod.infer<typeof authSearchSchema>

export const settingsSearchSchema = zod.object({
  error: searchText(),
  tab: searchChoice({ choices: SETTINGS_TABS, fallback: SETTINGS_TAB.PROFILE }),
})

export const emailSchema = zod.email({ error: "emailInvalid" }).max(EMAIL_MAX_LENGTH, {
  error: "emailMaxLength",
})

const AVATAR_HOSTS: ReadonlySet<string> = new Set(Object.values(OAUTH_CLIENTS).map(({ avatarHost }) => avatarHost))

export const imageUrlSchema = zod
  .url({ protocol: /^https$/u })
  .max(IMAGE_URL_MAX_LENGTH)
  .refine((url) => AVATAR_HOSTS.has(URL.parse(url)?.hostname ?? ""))

export const nameSchema = zod.string().min(MIN_FIELD_LENGTH, { error: "nameRequired" }).max(NAME_MAX_LENGTH, { error: "nameMaxLength" })

export const signInPasswordSchema = zod.string().min(MIN_FIELD_LENGTH, { error: "passwordRequired" })

export const strictPasswordSchema = zod
  .string()
  .min(MIN_FIELD_LENGTH, { error: "passwordRequired" })
  .min(PASSWORD_MIN_LENGTH, { error: "passwordMinLength" })
  .max(PASSWORD_MAX_LENGTH, { error: "passwordMaxLength" })

const emailFormSchema = zod.object({
  email: emailSchema,
})

export const signUpWithPasswordSchema = zod.object({
  callbackURL: callbackPathSchema.optional(),
  email: emailSchema,
  name: nameSchema,
  password: strictPasswordSchema,
})

export const signInWithPasswordSchema = emailFormSchema.extend({
  password: signInPasswordSchema,
})
