import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import type { E2e } from "~/e2e/e2e.types"
import { ROUTES } from "~/src/routes"

export const GOOGLE_AUTHORIZE_PATH = "/o/oauth2/v2/auth"

export const GOOGLE_AUTHORIZE_TEST_PATH = "/__test/google/authorize"

export const GOOGLE_CALLBACK_PATH = `${ROUTES.API.AUTH.BASE}/callback/${AUTH.PROVIDER.GOOGLE}`

export const GOOGLE_IDENTITY_PARAM = "identity"

export const GOOGLE_SCOPES = ["openid", "email", "profile"] as const

export const GOOGLE_PKCE_METHOD = "S256"

const encode = (fields: Record<string, string>): string => new URLSearchParams(fields).toString()

const decode = (encoded: string): Record<string, string> => Object.fromEntries(new URLSearchParams(encoded))

export const googleTestIdentityParam = (identity: E2e["googleIdentity"]): string => encode(identity)

export const googleTestIdentity = (encoded: string): E2e["googleIdentity"] | undefined =>
  testingZodSchemas.googleIdentity.safeParse(decode(encoded)).data

export const googleTestCode = (grant: E2e["googleGrant"]): string => encode(grant)

export const googleTestGrant = (code: string): E2e["googleGrant"] | undefined => testingZodSchemas.googleGrant.safeParse(decode(code)).data
